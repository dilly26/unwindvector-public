import bs58 from "bs58";
import { amount } from "./engine.ts";
import { address, budget, CPMM, readJson, solanaRead } from "./providers.ts";
import { isRecord } from "./quote.ts";
import { type LiquidityPool, type LiquidityPosition, type WalletActivity, solMint, usdcMint } from "./trade-data.ts";

const nonNegative = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
const tokenSymbol = (mint: string, value: unknown) => mint === solMint ? "SOL"
	: typeof value === "string" && value.trim() ? value.trim().slice(0, 16).toUpperCase() : "Token";
const cache = new Map<string, { expires: number; value: Promise<LiquidityPool[]> }>();
let poolRequests = 0;

export async function liquidityPools(first: string | null, second: string | null, request = fetch) {
	const mints = first || second ? [address(first), address(second)].sort() : [];
	const key = mints.join(",");
	if (mints.length && mints[0] === mints[1]) throw Error("Choose two different Solana tokens.");
	const cached = cache.get(key);
	if (cached && cached.expires > Date.now()) return cached.value;
	if (poolRequests >= 4) throw Error("Raydium request limit reached. Try again shortly.");
	const params = new URLSearchParams({ poolType: "standard", poolSortField: "liquidity", sortType: "desc", pageSize: "50", page: "1" });
	if (mints.length) {
		params.set("mint1", mints[0]);
		params.set("mint2", mints[1]);
	}
	const value = (async () => {
		const response = await request("https://api-v3.raydium.io/pools/info/" + (mints.length ? "mint?" : "list?") + params, {
			cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
		});
		const payload = await readJson(response, "Raydium pool data is temporarily unavailable.");
		if (payload?.success !== true || !Array.isArray(payload?.data?.data)) throw Error("Raydium returned invalid pool data.");
		return (payload.data.data as unknown[]).slice(0, 50).flatMap((item): LiquidityPool[] => {
			if (!isRecord(item) || item.programId !== CPMM || !isRecord(item.mintA) || !isRecord(item.mintB) ||
				!isRecord(item.lpMint)) return [];
			try {
				const a = address(item.mintA.address);
				const b = address(item.mintB.address);
				if (a === b || (mints.length && (!mints.includes(a) || !mints.includes(b)))) return [];
				const config = isRecord(item.config) ? item.config : {};
				const protocol = nonNegative(config.protocolFeeRate);
				const fund = nonNegative(config.fundFeeRate);
				const lpFeeShare = protocol !== null && fund !== null && protocol + fund <= 1_000_000
					? (1_000_000 - protocol - fund) / 1_000_000 : null;
				const day = isRecord(item.day) ? item.day : {};
				const fees = nonNegative(day.volumeFee);
				const tradeFee = nonNegative(config.tradeFeeRate);
				return [{
					id: address(item.id), lpMint: address(item.lpMint.address),
					pair: tokenSymbol(a, item.mintA.symbol) + " / " + tokenSymbol(b, item.mintB.symbol),
					tvl: nonNegative(item.tvl), volume24h: nonNegative(day.volume),
					feeRate: tradeFee !== null && tradeFee < 1_000_000 ? tradeFee / 1_000_000 : null,
					lpFeeShare, lpFees24h: fees !== null && lpFeeShare !== null ? fees * lpFeeShare : null,
					usdcPair: a === usdcMint || b === usdcMint,
				}];
			} catch {
				return [];
			}
		}).slice(0, 12);
	})();
	poolRequests++;
	cache.delete(key);
	if (cache.size >= 64) cache.delete(cache.keys().next().value!);
	cache.set(key, { expires: Date.now() + 60_000, value });
	try {
		return await value;
	} catch (error) {
		if (cache.get(key)?.value === value) cache.delete(key);
		throw error;
	} finally {
		poolRequests--;
	}
}

export async function terminalRpc(method: string, params: unknown[]) {
	if (process.env.DATABASE_URL) await budget("rpc");
	return solanaRead(method, params, process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com");
}

const publicDevnet = "https://api.devnet.solana.com";
let checkedDevnet: { url: string; until: number; check: Promise<void> } | undefined;

export async function devnetRpc(method: string, params: unknown[]) {
	const url = process.env.SOLANA_DEVNET_RPC_URL || publicDevnet;
	if (url !== publicDevnet) {
		// Prevent a misconfigured private RPC from showing mainnet funds as test funds.
		if (checkedDevnet?.url !== url || checkedDevnet.until <= Date.now()) {
			const check = (async () => {
				if (process.env.DATABASE_URL) await budget("rpc");
				if (await solanaRead("getGenesisHash", [], url) !== "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG")
					throw Error("Solana RPC is not connected to Devnet.");
			})();
			checkedDevnet = { url, until: Date.now() + 300_000, check };
		}
		const pending = checkedDevnet;
		try {
			await pending.check;
		} catch (error) {
			if (checkedDevnet === pending) checkedDevnet = undefined;
			throw error;
		}
	}
	if (process.env.DATABASE_URL) await budget("rpc");
	return solanaRead(method, params, url);
}

const programs = [
	["SPL", "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"],
	["Token-2022", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"],
] as const;

export async function devnetBalance(owner: unknown, read = devnetRpc) {
	const wallet = address(owner);
	const [result, inventories] = await Promise.all([
		read("getBalance", [wallet, { commitment: "confirmed" }]),
		Promise.allSettled(programs.map(async ([program, programId]) => {
			const response = await read("getTokenAccountsByOwner", [
				wallet, { programId }, { encoding: "jsonParsed", commitment: "confirmed" },
			]);
			if (!Array.isArray(response?.value)) throw Error("Missing Devnet accounts.");
			const seen = new Set<string>();
			const balances = new Map<string, { amount: string; decimals: number }>();
			for (const row of response.value) {
				const key = address(row?.pubkey);
				const parsed = row.account?.data?.parsed;
				const info = parsed?.info;
				const mint = address(info?.mint);
				const previous = balances.get(mint);
				const decimals = info.tokenAmount?.decimals;
				if (seen.has(key) || row.account.owner !== programId || parsed.type !== "account" ||
					info.owner !== wallet || !["initialized", "frozen"].includes(info.state) ||
					!Number.isInteger(decimals) || decimals < 0 || decimals > 255 ||
					(previous && previous.decimals !== decimals)) throw Error("Inconsistent Devnet token data.");
				seen.add(key);
				const units = BigInt(previous?.amount ?? "0") + amount(info.tokenAmount.amount, "token balance");
				if (units >= 1n << 64n) throw Error("Invalid Devnet token total.");
				balances.set(mint, { amount: String(units), decimals });
			}
			return [...balances].flatMap(([mint, balance]) =>
				balance.amount === "0" ? [] : [{ mint, program, ...balance }]);
		})),
	]);
	if (!Number.isSafeInteger(result?.value) || result.value < 0)
		throw Error("Solana returned an invalid Devnet balance.");
	return {
		solLamports: String(result.value),
		tokens: inventories.flatMap(item => item.status === "fulfilled" ? item.value : []),
		tokensPartial: inventories.some(item => item.status === "rejected"),
	};
}

export async function walletActivity(owner: unknown, read = terminalRpc): Promise<WalletActivity[]> {
	const rows: unknown = await read("getSignaturesForAddress", [address(owner), { limit: 10, commitment: "confirmed" }]);
	if (!Array.isArray(rows)) throw Error("Solana returned invalid activity.");
	const entries = rows.slice(0, 10).flatMap((row): WalletActivity[] => {
		if (!isRecord(row) || typeof row.signature !== "string" || row.signature.length > 88 ||
			bs58.decodeUnsafe(row.signature)?.length !== 64 || typeof row.slot !== "number" ||
			!Number.isSafeInteger(row.slot) || row.slot <= 0 || !Object.hasOwn(row, "err")) return [];
		const value = nonNegative(row.blockTime);
		return [{ signature: row.signature, slot: row.slot, failed: row.err !== null, timestamp: value !== null && value < 8.64e12 ? value : null }];
	});
	if (rows.length && !entries.length) throw Error("Solana returned invalid activity.");
	return entries;
}

export async function liquidityPosition(owner: unknown, mint: unknown, read = terminalRpc): Promise<LiquidityPosition> {
	const wallet = address(owner);
	const lpMint = address(mint);
	const [supply, accounts] = await Promise.all([
		read("getTokenSupply", [lpMint, { commitment: "confirmed" }]),
		read("getTokenAccountsByOwner", [wallet, { mint: lpMint }, { encoding: "jsonParsed", commitment: "confirmed" }]),
	]);
	const decimals = supply?.value?.decimals;
	if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18 || !Array.isArray(accounts?.value) ||
		accounts.value.length > 128 ||
		!Number.isSafeInteger(supply?.context?.slot) || !Number.isSafeInteger(accounts?.context?.slot) ||
		Math.abs(supply.context.slot - accounts.context.slot) > 64)
		throw Error("Solana could not verify this LP balance.");
	const total = amount(supply.value.amount, "LP supply");
	let units = 0n;
	for (const account of accounts.value) {
		const info = account?.account?.data?.parsed?.info;
		if (info?.owner === wallet && info.mint === lpMint && info.tokenAmount?.decimals === decimals &&
			(info.state === "initialized" || info.state === "frozen"))
			units += amount(info.tokenAmount.amount, "LP balance");
	}
	if (units > total) throw Error("Solana could not verify this LP balance.");
	return { units: String(units), decimals, share: total ? Number(units) / Number(total) : 0 };
}
