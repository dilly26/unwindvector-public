import { address, readJson } from "./providers.ts";
import { amount } from "./engine.ts";
import { isRecord } from "./quote.ts";

type Asset = { mint: string; symbol: string; decimals: number };
export type TestPair = { input: Asset; output: Asset };

async function get(url: URL, request: typeof fetch) {
	const failure = "Raydium Devnet is temporarily unavailable. Try again.";
	const response = await request(url, {
		cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
	}).catch(() => { throw Error(failure); });
	if (response.status === 429) throw Error("Raydium request limit reached. Try again shortly.");
	const result = await readJson(response, failure);
	if (result?.success !== true) throw Error("Raydium Devnet has no route for this amount. Try another pair or size.");
	return result.data;
}

function asset(value: unknown): Asset {
	if (!isRecord(value) || typeof value.decimals !== "number" || !Number.isInteger(value.decimals) ||
		value.decimals < 0 || value.decimals > 18) throw Error("Unsupported token precision");
	const mint = address(value.address);
	const symbol = typeof value.symbol === "string" && /^[a-zA-Z0-9._-]{1,16}$/.test(value.symbol) ? value.symbol : "Token";
	return { mint, symbol, decimals: value.decimals };
}

export async function testPairs(request = fetch) {
	const result = await get(new URL("https://api-v3-devnet.raydium.io/pools/info/list?poolType=standard&poolSortField=liquidity&sortType=desc&pageSize=50&page=1"), request);
	const pairs = new Map<string, TestPair>();
	if (Array.isArray(result?.data)) for (const pool of result.data.slice(0, 50)) {
		try {
			const input = asset(pool.mintA);
			const output = asset(pool.mintB);
			if (input.mint !== output.mint && pool.mintAmountA > 0 && pool.mintAmountB > 0)
				pairs.set([input.mint, output.mint].sort().join(":"), { input, output });
		} catch { /* Skip malformed pool metadata. */ }
	}
	if (!pairs.size) throw Error("Raydium Devnet pairs unavailable. Try again shortly.");
	return [...pairs.values()];
}

export async function testQuote(body: Record<string, unknown>, request = fetch) {
	const inputMint = address(body.inputMint);
	const outputMint = address(body.outputMint);
	const input = amount(body.atomicAmount, "input");
	if (inputMint === outputMint || !input) throw Error("Enter a valid test pair and amount.");
	const url = new URL("https://transaction-v1-devnet.raydium.io/compute/swap-base-in");
	url.search = new URLSearchParams({ inputMint, outputMint, amount: String(input), slippageBps: "50", txVersion: "V0" }).toString();
	const data = await get(url, request);
	const output = amount(data?.outputAmount, "output");
	const minimum = amount(data?.otherAmountThreshold, "minimum");
	if (data.inputMint !== inputMint || data.outputMint !== outputMint || data.inputAmount !== String(input) ||
		data.swapType !== "BaseIn" || data.slippageBps !== 50 || !minimum || minimum > output ||
		minimum < output * 9950n / 10000n || !Array.isArray(data.routePlan) || !data.routePlan.length)
		throw Error("Raydium Devnet quote could not be verified.");
	return { output: String(output), minimum: String(minimum) };
}
