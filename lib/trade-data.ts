export type TradeToken = { mint: string; symbol: string; name: string; decimals: number; verified: boolean };
export const solMint = "So11111111111111111111111111111111111111112";
export const usdcMint = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const mainnet = "solana:mainnet";
export const devnet = "solana:devnet";
export type SolanaNetwork = "mainnet" | "devnet";
export const defaultTokens: TradeToken[] = [
	{ mint: solMint, symbol: "SOL", name: "Solana", decimals: 9, verified: true },
	{ mint: usdcMint, symbol: "USDC", name: "USD Coin", decimals: 6, verified: true },
];

export type SwapQuote = {
	inputMint: string;
	outputMint: string;
	inAmount: string;
	outAmount: string;
	minimumOutput: string;
	slippageBps: number;
	priceImpact: number | null;
	router: string | null;
	platformFeeBps: number | null;
	networkFeeLamports: number | null;
	priorityFeeLamports: number | null;
	rentFeeLamports: number | null;
	fetchedAt: string;
	providerExpiry: string | null;
};
export type SwapOrder = SwapQuote & { transaction: string; token: string; expiresAt: number };
export type SwapResult = { status: "confirmed" | "failed" | "unknown"; signature: string | null; outputAmount: string | null };
export type LiquidityPool = {
	id: string;
	lpMint: string;
	pair: string;
	tvl: number | null;
	volume24h: number | null;
	feeRate: number | null;
	lpFeeShare: number | null;
	lpFees24h: number | null;
	usdcPair: boolean;
};
export type LiquidityPosition = { units: string; decimals: number; share: number };
export type WalletActivity = { signature: string; failed: boolean; slot: number; timestamp: number | null };

export function atomic(value: string, decimals: number) {
	if (!/^\d{1,20}(\.\d{1,18})?$/.test(value)) throw Error("Enter a valid token amount.");
	const [whole, fraction = ""] = value.split(".");
	if (fraction.length > decimals) throw Error("The amount has too many decimal places for this token.");
	const result = BigInt(whole + fraction.padEnd(decimals, "0"));
	if (result <= 0n || result > (1n << 64n) - 1n) throw Error("Enter an amount greater than zero within the supported range.");
	return String(result);
}

export function displayAmount(value: string, decimals: number) {
	if (!decimals) return value;
	const raw = value.padStart(decimals + 1, "0");
	return raw.slice(0, -decimals) + "." + raw.slice(-decimals).replace(/0+$/, "").padEnd(2, "0");
}
