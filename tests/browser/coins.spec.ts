import { expect, test } from "@playwright/test";

const bitcoin = { id: "bitcoin", name: "Bitcoin", symbol: "btc", rank: 1, image: null };
const solana = { id: "solana", name: "Solana", symbol: "sol", rank: 6, image: null };
const time = "2026-12-10T00:00:00.000Z";
const feed = <T>(data: T, stale = false) => ({ data, fetchedAt: time, stale });

test("browse, search, watch and chart a coin on mobile", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.route("**/api/coin-explorer/**", (route) => {
		const url = new URL(route.request().url());
		const euro = url.searchParams.get("currency") === "eur";
		if (url.pathname.endsWith("/markets")) {
			const hasWatchlist = url.searchParams.has("ids");
			const coin = hasWatchlist ? solana : bitcoin;
			return route.fulfill({ json: feed([{ ...coin, price: euro ? 90 : 100, cap: 1000000, change: 0, volume: 50000 }]) });
		}
		if (url.pathname.endsWith("/search")) return route.fulfill({ json: feed([solana]) });
		if (url.pathname.endsWith("/chart")) return route.fulfill({ json: feed([[Date.parse(time) - 3600000, 65], [Date.parse(time), 73]]) });
		return route.fulfill({ json: feed({
			...solana, price: 73, change: 2, cap: 25000000, volume: 950000, fullyDiluted: null,
			circulating: 300, total: 500, maximum: null, high: 80, low: 68, ath: 260, updatedAt: time,
			description: "A blockchain project.", website: null, categories: ["Layer 1"],
		}) });
	});
	await page.goto("/");
	await page.getByRole("link", { name: /Explore coin prices/ }).click();
	await expect(page.getByRole("link", { name: "Bitcoin BTC" })).toBeVisible();
	await page.getByLabel("Currency").selectOption("eur");
	await expect(page.getByText("€90.00")).toBeVisible();
	await page.getByRole("searchbox").fill("sol");
	await page.getByRole("button", { name: "Search", exact: true }).click();
	await page.getByRole("button", { name: "Watch Solana" }).click();
	await page.getByRole("button", { name: "Watchlist (1)" }).click();
	await page.getByRole("link", { name: "Solana SOL" }).click();
	await expect(page.getByRole("heading", { name: "Solana SOL" })).toBeVisible();
	await expect(page.getByText("Powered by")).toBeVisible();
	await expect(page.getByText("Retrieved", { exact: false })).toHaveCount(0);
	await expect(page.getByRole("slider", { name: "Explore price points" })).toBeVisible();
	const chartRequest = page.waitForRequest(/\/chart\?currency=eur&days=30$/);
	await page.getByRole("button", { name: "30D", exact: true }).click();
	await chartRequest;
	await page.getByRole("slider").press("Home");
	await expect(page.getByRole("slider")).toHaveAttribute("aria-valuetext", /€65\.00/);
	const plot = await page.getByRole("slider").boundingBox();
	expect(plot).toBeTruthy();
	await page.mouse.move(plot!.x + plot!.width - 5, plot!.y + 10);
	await expect(page.getByRole("slider")).toHaveAttribute("aria-valuetext", /€73\.00/);
	await page.mouse.wheel(-60, 0);
	await expect(page.getByRole("slider")).toHaveAttribute("aria-valuetext", /€65\.00/);
	await expect(page.getByText("A blockchain project.")).toBeVisible();
	await page.reload();
	await expect(page.getByRole("button", { name: "Remove Solana" })).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("shows a recoverable CoinGecko error and labels stale data honestly", async ({ page, request }) => {
	const bad = await request.get("/api/coin-explorer/markets?page=0");
	expect(bad.status()).toBe(400);
	let calls = 0;
	await page.route("**/api/coin-explorer/markets?*", (route) => {
		calls++;
		if (calls === 1) return route.fulfill({ status: 503, json: { error: "CoinGecko is unavailable." } });
		return route.fulfill({ json: feed([{ ...bitcoin, price: 100, cap: null, volume: null, change: null }], true) });
	});
	await page.goto("/coins");
	await expect(page.getByText("CoinGecko is unavailable.")).toBeVisible();
	await page.getByRole("button", { name: "Retry" }).click();
	await expect(page.getByText("CoinGecko is delayed.", { exact: false })).toBeVisible();
	await expect(page.getByRole("link", { name: "Bitcoin BTC" })).toBeVisible();
});

test("live CoinGecko markets, search, profile and chart", async ({ page }) => {
	test.skip(process.env.UV_VERIFY_COINS_LIVE !== "1", "Set UV_VERIFY_COINS_LIVE=1 to check real CoinGecko data.");
	test.setTimeout(60_000);
	await page.goto("/coins");
	await expect(page.getByRole("link", { name: "Bitcoin BTC" })).toBeVisible({ timeout: 20_000 });
	await page.getByRole("searchbox").fill("solana");
	await page.getByRole("button", { name: "Search", exact: true }).click();
	await page.getByRole("link", { name: "Solana SOL", exact: true }).click({ timeout: 20_000 });
	await expect(page.getByRole("heading", { name: "Solana SOL" })).toBeVisible({ timeout: 20_000 });
	await expect(page.getByRole("slider", { name: "Explore price points" })).toBeVisible({ timeout: 20_000 });
	await expect(page.getByRole("heading", { name: "Market statistics" })).toBeVisible();
});
