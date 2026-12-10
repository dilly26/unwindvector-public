import { amount } from "./engine.ts";
import { address, readJson } from "./providers.ts";
import { type SwapQuote, solMint, usdcMint } from "./trade-data.ts";

const host = "https://api.jup.ag";
const finite = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : null;
export const isRecord = (value: unknown): value is Record<string, unknown> =>
	value !== null && typeof value === "object" && !Array.isArray(value);

export async function jupiter(path: string, request: typeof fetch, reserveQuota?: () => Promise<void>, body?: unknown) {
	await reserveQuota?.();
	const headers = new Headers({ accept: "application/json" });
	const key = process.env.JUPITER_API_KEY?.trim();
	if (key) headers.set("x-api-key", key);
	if (body) headers.set("content-type", "application/json");
	const response = await request(host + path, {
		headers, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(body ? 50_000 : 8000),
		...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
	});
	if (!response.ok) {
		void response.body?.cancel().catch(() => {});
		if (response.status === 429) throw Error("Jupiter request limit reached. Try again shortly.");
		if (response.status === 400 || response.status === 404)
			throw Error("Jupiter could not find a route for the selected pair and amount.");
		throw Error("Jupiter service is unavailable (HTTP " + response.status + ").");
	}
	return readJson(response, "Jupiter returned an invalid quote response");
}

export async function getOrder(input: unknown, request: typeof fetch, reserveQuota?: () => Promise<void>, taker?: string) {
	if (!isRecord(input)) throw Error("Enter an amount and select a token pair.");
	const { direction, atomicAmount, slippageBps } = input;
	const legacy = input.inputMint === undefined && input.outputMint === undefined;
	if (legacy && direction !== "buy" && direction !== "sell") throw Error("Choose buy or sell");
	const inputMint = legacy ? direction === "buy" ? usdcMint : solMint : address(input.inputMint);
	const outputMint = legacy ? direction === "buy" ? solMint : usdcMint : address(input.outputMint);
	if (inputMint === outputMint) throw Error("Choose two different Solana tokens.");
	if (amount(atomicAmount, "trade amount") === 0n) throw Error("Enter an amount greater than zero");
	if (!Number.isInteger(slippageBps) || (slippageBps as number) < 0 || (slippageBps as number) > 1000)
		throw Error("Slippage must be between 0 and 10 percent");
	const params = new URLSearchParams({ inputMint, outputMint, amount: atomicAmount as string, slippageBps: String(slippageBps) });
	if (taker) params.set("taker", taker);
	const data = await jupiter("/swap/v2/order?" + params, request, reserveQuota);
	if (!isRecord(data)) throw Error("Jupiter returned an invalid quote response");
	if (data.errorCode !== undefined && data.errorCode !== null && Number(data.errorCode) !== 0)
		throw Error(taker ? "Jupiter could not prepare this swap. Check the pair, amount and wallet funds." : "Jupiter could not find a route for the selected pair and amount.");
	const output = amount(data.outAmount, "quoted output");
	const minimum = amount(data.otherAmountThreshold, "minimum output");
	const effectiveSlippage = data.slippageBps;
	if ((taker && data.taker !== taker) || (data.swapMode !== undefined && data.swapMode !== "ExactIn") ||
		data.inputMint !== inputMint || data.outputMint !== outputMint || data.inAmount !== atomicAmount ||
		typeof effectiveSlippage !== "number" || !Number.isInteger(effectiveSlippage) ||
		effectiveSlippage < 0 || effectiveSlippage > (slippageBps as number) || output <= 0n || minimum <= 0n ||
		minimum > output || minimum < output * BigInt(10000 - effectiveSlippage) / 10000n)
		throw Error("The quote could not be verified");
	const quote: SwapQuote = {
		inputMint, outputMint, inAmount: atomicAmount as string, outAmount: data.outAmount as string,
		minimumOutput: data.otherAmountThreshold as string, slippageBps: effectiveSlippage,
		priceImpact: finite(data.priceImpactPct) ?? finite(data.priceImpact),
		router: typeof data.router === "string" ? data.router.slice(0, 60) : null,
		platformFeeBps: finite(data.feeBps),
		networkFeeLamports: finite(data.signatureFeeLamports),
		priorityFeeLamports: finite(data.prioritizationFeeLamports),
		rentFeeLamports: finite(data.rentFeeLamports),
		fetchedAt: new Date().toISOString(),
		providerExpiry: typeof data.expireAt === "string" && Number.isFinite(Date.parse(data.expireAt)) ? data.expireAt : null,
	};
	return { quote, data };
}

export async function paperQuote(input: unknown, request = fetch, reserveQuota?: () => Promise<void>) {
	return (await getOrder(input, request, reserveQuota)).quote;
}
