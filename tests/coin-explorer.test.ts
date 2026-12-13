import assert from "node:assert/strict";
import test from "node:test";
import { coinExplorerData, createCoinExplorer } from "../lib/coin-explorer.ts";

const bitcoin = { id: "bitcoin", name: "Bitcoin", symbol: "btc", market_cap_rank: 1 };

test("coin feed deduplicates concurrent requests and serves timestamped stale data after a rate limit", async () => {
	let calls = 0;
	let clock = Date.UTC(2026, 0, 1);
	const source = createCoinExplorer(async (url, options) => {
		calls++;
		assert.equal(new URL(String(url)).origin, "https://api.coingecko.com");
		assert.equal(new Headers(options?.headers).get("x-cg-demo-api-key"), "demo-fixture");
		assert.equal(options?.redirect, "error");
		if (calls === 1) return Response.json([{ ...bitcoin, current_price: 41234, price_change_percentage_24h: 0 }]);
		return new Response("private upstream error", { status: 429, headers: { "retry-after": "90" } });
	}, { COINGECKO_DEMO_API_KEY: "demo-fixture" }, () => clock);
	const initial = await Promise.all([source.markets("usd", 1), source.markets("usd", 1)]);
	assert.equal(calls, 1);
	assert.deepEqual(initial[0], initial[1]);
	assert.equal(initial[0].data[0].change, 0);
	assert.equal(initial[0].data[0].volume, null);
	assert.equal(initial[0].stale, false);
	clock += 121_000;
	const stale = await source.markets("usd", 1);
	assert.equal(stale.stale, true);
	assert.equal(stale.fetchedAt, initial[0].fetchedAt);
	await assert.rejects(source.markets("eur", 1), { status: 429, retryAfter: 90 });
	assert.equal(calls, 2);
});

test("coin profiles share one Pro lookup across currencies and project only expected fields", async () => {
	let calls = 0;
	let quota = "";
	const source = createCoinExplorer(async (url, options) => {
		calls++;
		assert.equal(new URL(String(url)).origin, "https://pro-api.coingecko.com");
		assert.equal(new Headers(options?.headers).get("x-cg-pro-api-key"), "pro-fixture");
		return Response.json({
			...bitcoin, image: { small: "https://bad.example/image.png" }, description: { en: "<p>A coin</p>" },
			categories: ["Layer 1", "FTX Holdings", "DeFi", "ftx", "Payments", "Other", "Extra"],
			links: { homepage: ["javascript:alert(1)", "https://bitcoin.org/"] },
			market_data: { current_price: { usd: 100, inr: 7000 }, price_change_percentage_24h: 0 },
		});
	}, { COINGECKO_API_KEY: "pro-fixture", COINGECKO_DEMO_API_KEY: "demo-fixture", DATABASE_URL: "fixture" },
	Date.now, async (value) => { quota = value ?? ""; });
	const rupees = await source.details("bitcoin", "inr");
	const dollars = await source.details("bitcoin", "usd");
	assert.equal(calls, 1);
	assert.equal(quota, "market");
	assert.equal(rupees.data.price, 7000);
	assert.equal(rupees.data.change, null);
	assert.equal(dollars.data.change, 0);
	assert.equal(dollars.data.image, null);
	assert.equal(dollars.data.website, "https://bitcoin.org/");
	assert.equal(dollars.data.description, "A coin");
	assert.deepEqual(dollars.data.categories, ["Layer 1", "DeFi", "Payments", "Other"]);
	assert.deepEqual(rupees.data.categories, dollars.data.categories);
});

test("coin explorer bounds inputs and sanitizes historical points before returning them", async () => {
	const source = createCoinExplorer(async () => Response.json({ prices: [
		[1600, 2], [800, 1], [800, 3], [1200, null], [1400, -1], [1e16, 1],
	] }), {});
	assert.throws(() => coinExplorerData(["coins", "../bitcoin"], new URLSearchParams(), source), { status: 400 });
	assert.throws(() => coinExplorerData(["markets"], new URLSearchParams({ ids: "" }), source), { status: 400 });
	assert.throws(() => coinExplorerData(["coins", "bitcoin", "chart"], new URLSearchParams({ days: "10000" }), source), { status: 400 });
	assert.throws(() => coinExplorerData(["markets"], new URLSearchParams({ currency: "xyz" }), source), { status: 400 });
	assert.deepEqual((await source.chart("bitcoin", "usd", 7)).data, [[800, 3], [1600, 2]]);
});
