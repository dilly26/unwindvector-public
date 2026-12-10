import { pathToFileURL } from "node:url";
import bs58 from "bs58";
import { amount, defaults } from "../lib/engine.ts";
import { USDC } from "../lib/providers.ts";

function solanaAddress(value, setting) {
	if (typeof value !== "string" || value.length > 44 || bs58.decodeUnsafe(value)?.length !== 32)
		throw Error("Set a valid Solana address in " + setting);
	return value;
}

function appOrigin(value) {
	let url;
	try {
		url = new URL(value);
	} catch {
		throw Error("Set APP_ORIGIN to the application origin");
	}
	const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
	if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
		url.href !== url.origin + "/")
		throw Error("APP_ORIGIN must be an HTTPS origin or loopback HTTP");
	return url.origin;
}

export async function verifyLive(env, request = fetch) {
	const origin = appOrigin(env.APP_ORIGIN);
	const pool = solanaAddress(env.LIVE_POOL_ADDRESS, "LIVE_POOL_ADDRESS");
	const owner = solanaAddress(env.LIVE_DEMO_WALLET, "LIVE_DEMO_WALLET");
	const position = amount(env.LIVE_DEMO_AMOUNT_ATOMIC, "LIVE_DEMO_AMOUNT_ATOMIC");
	if (position === 0n) throw Error("The demo position must be greater than zero");

	async function api(path, body) {
		let response;
		try {
			response = await request(origin + "/api/" + path, {
				method: body === undefined ? "GET" : "POST",
				headers: body === undefined ? undefined : {
					"content-type": "application/json",
					"x-uv-request": "1",
					origin,
				},
				body: body === undefined ? undefined : JSON.stringify(body),
				redirect: "error",
				signal: AbortSignal.timeout(45000),
			});
		} catch {
			throw Error("Live smoke request failed at " + path);
		}
		if (!response.ok) throw Error("Live smoke received HTTP " + response.status + " at " + path);
		try {
			return await response.json();
		} catch {
			throw Error("Invalid JSON at " + path);
		}
	}

	const holdings = await api("wallets/read", { owner, pool });
	if (!Number.isSafeInteger(holdings.slot) || holdings.slot <= 0 || holdings.truncated ||
		amount(holdings.token, "observed balance") < position)
		throw Error("The public demo wallet has insufficient position or incomplete coverage");

	const receipt = await api("rehearsals", {
		mode: "live",
		role: "Trade",
		pool,
		policy: { ...defaults, token: String(position), lp: "0", burn: "0", floor: "0" },
	});
	const { evidence, baseline, stress, fingerprint } = receipt;
	const markTimes = {
		[evidence?.mint]: evidence?.markTimes?.[evidence?.mint],
		[USDC]: evidence?.markTimes?.[USDC],
	};
	if (evidence?.mode !== "live" || evidence.id !== pool ||
		!Number.isSafeInteger(evidence.slot) || evidence.slot <= 0 ||
		!evidence.mint || evidence.mint === USDC ||
		!Object.values(markTimes).every((time) => Number.isFinite(time) && time > 0) ||
		!Number.isFinite(Date.parse(evidence.fetched)) ||
		!Number.isFinite(baseline?.cost) || !Number.isFinite(stress?.cost) ||
		amount(baseline?.cash, "baseline cash") === 0n || amount(stress?.cash, "stress cash") === 0n ||
		typeof fingerprint !== "string" || !/^[a-f\d]{64}$/.test(fingerprint))
		throw Error("Live receipt is incomplete or missing fresh reference marks");
	const activity = evidence.activity;
	if (activity?.windowHours !== 24 || !Number.isSafeInteger(activity.count) || activity.count < 1 ||
		!Number.isFinite(Date.parse(activity.latest)))
		throw Error("Live receipt is missing verified recent market activity");
	return {
		pool,
		walletSlot: holdings.slot,
		poolSlot: evidence.slot,
		fetched: evidence.fetched,
		markTimes,
		recentTradeCount: activity.count,
		latestTrade: activity.latest,
		guestReceipt: "verified",
	};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	try {
		console.log(JSON.stringify(await verifyLive(process.env)));
	} catch (error) {
		console.error(error.message);
		process.exitCode = 1;
	}
}
