import bs58 from "bs58";
import { createHash } from "node:crypto";
import postgres from "postgres";
import { amount, replay, type Policy, type Pool } from "./engine.ts";
export const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const CPMM = "CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C";
const SPL = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
	AUTHORITY = "GpMZbSM2GgvTKHJirzeGfMFoaZ8UR2X7F4v8vHTvxFbL",
	COMPUTE_BUDGET = "ComputeBudget111111111111111111111111111111",
	EXACT_INPUT = createHash("sha256").update("global:swap_base_input").digest().subarray(0, 8);
export function address(value: unknown): string {
	if (
		typeof value !== "string" ||
		!(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/).test(value) ||
		bs58.decodeUnsafe(value)?.length !== 32
	)
		throw Error("Enter a valid Solana address");
	return value;
}
let db: ReturnType<typeof postgres> | undefined;
export function database() {
	if (!process.env.DATABASE_URL) throw Error("Database configuration required");
	return (db ??= postgres(process.env.DATABASE_URL, {
		ssl: { rejectUnauthorized: true },
		max: 2,
		prepare: false,
		connect_timeout: 5,
		connection: { statement_timeout: 3000 },
	}));
}
export async function budget(provider: "market" | "coin-demo" | "rpc" | "quote" | "auth" | "storage" = "market", db = database()) {
	const now = Date.now();
	const [minute, day] = { market: [60, 2000], "coin-demo": [40, 1000], rpc: [180, 6000], quote: [30, 500], auth: [60, 1000], storage: [40, 1000] }[provider];
	const buckets: [string, number][] = [
		[(provider === "market" ? "" : provider + ":") + Math.floor(now / 60000) + ":minute", minute],
		[(provider === "market" ? "" : provider + ":") + Math.floor(now / 86400000) + ":day", day],
	];
	if (provider === "coin-demo") buckets.push(["coin-demo:" + new Date(now).toISOString().slice(0, 7) + ":month", 9000]);
	await db.begin(async (sql) => {
		for (const [bucket, limit] of buckets) {
			const rows =
				await sql`insert into quotas(bucket,calls) values(${bucket},1) on conflict(bucket) do update set calls=quotas.calls+1 where quotas.calls<${limit} returning calls`;
			if (!rows.length) throw Error("Service request budget reached");
		}
	});
}
export async function readJson(response: Response, failure: string, tooLarge = failure) {
	if (!response.ok || !response.body) throw Error(failure);
	const reader = response.body.getReader();
	const chunks: Uint8Array[] = [];
	let size = 0;
	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			size += value.length;
			if (size > 512 * 1024) {
				void reader.cancel().catch(() => {});
				throw Error(tooLarge);
			}
			chunks.push(value);
		}
		return JSON.parse(Buffer.concat(chunks, size).toString("utf8"));
	} catch (error) {
		throw Error(error instanceof Error && error.message === tooLarge ? tooLarge : failure);
	} finally {
		reader.releaseLock();
	}
}
const cache = new Map<string, { expires: number; value: Promise<any> }>();
export function coinGeckoRequest(path: string) {
	const key = process.env.COINGECKO_API_KEY;
	if (!key) throw Error("Live CoinGecko access is unavailable.");
	const prefix = path.startsWith("simple/token_price/solana?") ? "" : "onchain/";
	return fetch("https://pro-api.coingecko.com/api/v3/" + prefix + path, {
		headers: { "x-cg-pro-api-key": key },
		cache: "no-store",
		redirect: "error",
		signal: AbortSignal.timeout(6000),
	});
}
async function cg(path: string) {
	if (process.env.DATA_MODE !== "live" || !process.env.COINGECKO_API_KEY)
		throw Error(
			"Live CoinGecko access is unavailable. Use the practice example.",
		);
	const prev = cache.get(path);
	if (prev && prev.expires > Date.now()) return prev.value;
	const value = (async () => {
		for (let attempt = 0; ; attempt++) {
			await budget();
			const r = await coinGeckoRequest(path);
			if (r.ok) {
				const body = await readJson(r, "Market provider returned an invalid response");
				return body.data ?? body;
			}
			void r.body?.cancel().catch(() => {});
			if (attempt || r.status !== 429)
				throw Error("Market provider unavailable");
			const delay = Number(r.headers.get("retry-after") || 1);
			if (!Number.isFinite(delay) || delay < 0 || delay > 2)
				throw Error("Market provider rate limit");
			await new Promise((resolve) =>
				setTimeout(resolve, delay * 1000 + Math.random() * 150),
			);
		}
	})();
	if (cache.size >= 128) cache.delete(cache.keys().next().value!);
	cache.set(path, { expires: Date.now() + 15000, value });
	try {
		return await value;
	} catch (e) {
		if (cache.get(path)?.value === value) cache.delete(path);
		throw e;
	}
}
export async function trendingMarkets() {
	const rows = await cg("networks/solana/trending_pools?page=1");
	if (!Array.isArray(rows)) throw Error("Market provider returned an invalid response");
	return rows.slice(0, 20).map((row: any) => ({
		address: address(row.attributes.address),
		name: String(row.attributes.name ?? "").slice(0, 120),
		priceUsd: row.attributes.base_token_price_usd ?? null,
		change24h: row.attributes.price_change_percentage?.h24 ?? null,
		volume24hUsd: row.attributes.volume_usd?.h24 ?? null,
		reserveUsd: row.attributes.reserve_in_usd ?? null,
		buys24h: row.attributes.transactions?.h24?.buys ?? null,
		sells24h: row.attributes.transactions?.h24?.sells ?? null,
	}));
}
export async function rpc(method: string, params: unknown[]) {
	if (process.env.DATA_MODE !== "live" || !process.env.SOLANA_RPC_URL)
		throw Error("Live Solana RPC unavailable");
	await budget("rpc");
	return rpcRequest(method, params);
}
export async function rpcRequest(method: string, params: unknown[]) {
	if (process.env.DATA_MODE !== "live" || !process.env.SOLANA_RPC_URL)
		throw Error("Live Solana RPC unavailable");
	return solanaRead(method, params, process.env.SOLANA_RPC_URL);
}
export async function solanaRead(method: string, params: unknown[], rpcUrl: string) {
	const endpoint = URL.parse(rpcUrl);
	if (!endpoint || endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.hash)
		throw Error("Live Solana RPC requires a configured HTTPS endpoint");
	const r = await fetch(endpoint, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
		signal: AbortSignal.timeout(8000),
		cache: "no-store",
		redirect: "error",
	});
	const oversized = method === "getTokenAccountsByOwner"
		? "Wallet token-account response exceeds the supported size. Use a wallet with fewer token accounts."
		: undefined;
	const j = await readJson(r, "Solana provider unavailable", oversized);
	if (j?.jsonrpc !== "2.0" || j.id !== 1 || j.error || !Object.hasOwn(j, "result"))
		throw Error("Solana RPC could not read accounts");
	return j.result;
}
export async function walletSummary(owner: string, read = rpc) {
	address(owner);
	const [sol, tokens] = await Promise.all([
		read("getBalance", [owner, {commitment:"confirmed"}]),
		read("getTokenAccountsByOwner", [owner, {mint:USDC}, {encoding:"jsonParsed",commitment:"confirmed"}])
	]);
	if (!Number.isSafeInteger(sol?.value) || sol.value < 0 ||
		!Number.isSafeInteger(sol?.context?.slot) || sol.context.slot <= 0 ||
		!Number.isSafeInteger(tokens?.context?.slot) || tokens.context.slot <= 0 ||
		Math.abs(sol.context.slot - tokens.context.slot) > 64 || !Array.isArray(tokens.value))
		throw Error("Wallet and balance snapshot could not be verified");
	if (tokens.value.length > 128) throw Error("Wallet contains too many token accounts");
	let usdc = 0n;
	let excluded = 0;
	for (const item of tokens.value) {
		const info = item.account?.data?.parsed?.info;
		if (item?.account?.owner === SPL && info?.mint === USDC && info.owner === owner &&
			info.state === "initialized" && !info.delegate && info.tokenAmount?.decimals === 6)
			usdc = amount(String(usdc + amount(info.tokenAmount.amount, "wallet balance")), "wallet balance");
		else excluded++;
	}
	return {solLamports:String(sol.value),usdcAtomic:String(usdc),solSlot:sol.context.slot,tokenSlot:tokens.context.slot,excluded};
}
export async function markets(mint: string) {
	const rows = await cg("networks/solana/tokens/" + address(mint) + "/pools?page=1");
	if (!Array.isArray(rows)) throw Error("Market provider returned an invalid response");
	return rows
		.slice(0, 20)
		.filter((r: any) => exactPair(r, mint))
		.map((r: any) => ({
			name: String(r.attributes.name ?? "").slice(0, 120),
			address: address(r.attributes.address),
		}));
}
function exactPair(market: any, mint: string) {
	const base = market?.relationships?.base_token?.data?.id;
	const quote = market?.relationships?.quote_token?.data?.id;
	return mint !== USDC && [base, quote].includes("solana_" + mint) && [base, quote].includes("solana_" + USDC);
}
function recentActivity(rows: unknown, mint: string, now: number) {
	if (!Array.isArray(rows)) throw Error("Market provider returned invalid trade evidence");
	const sample = rows.slice(0, 300).flatMap((row: any) => {
		const trade = row?.attributes;
		const signature = trade?.tx_hash;
		const timestamp = typeof trade?.block_timestamp === "string" && trade.block_timestamp.length < 40
			? Date.parse(trade.block_timestamp) : NaN;
		const pair = [trade?.from_token_address, trade?.to_token_address];
		if (row?.type !== "trade" || trade?.is_anomalous === true || !pair.includes(mint) || !pair.includes(USDC) ||
			typeof signature !== "string" || !(/^[1-9A-HJ-NP-Za-km-z]{64,88}$/).test(signature) ||
			bs58.decodeUnsafe(signature)?.length !== 64 ||
			!Number.isFinite(timestamp) || timestamp > now || timestamp < now - 24 * 3600 * 1000) return [];
		const decimal = (value: unknown) => typeof value === "string" && /^(?:0|[1-9]\d{0,19})(?:\.\d{1,30})?$/.test(value) ? value : null;
		return [{ signature, timestamp: new Date(timestamp).toISOString(),
			fromMint: trade.from_token_address as string, toMint: trade.to_token_address as string,
			fromAmount: decimal(trade.from_token_amount), toAmount: decimal(trade.to_token_amount) }];
	}).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
	const seen = new Set<string>();
	const unique = sample.filter((trade) => {
		if (seen.has(trade.signature)) return false;
		seen.add(trade.signature);
		return true;
	});
	if (!unique.length) throw Error("Pool has no eligible CoinGecko trades in the past 24 hours");
	return { windowHours: 24, count: unique.length, latest: unique[0].timestamp, sample: unique.slice(0, 5) };
}
function unpack(v: any, owner: string, len: number, tag?: string) {
	if (v?.owner !== owner || v.data?.[1] !== "base64")
		throw Error("Unsupported account owner or encoding");
	const b = Buffer.from(v.data[0], "base64");
	if (
		b.length !== len ||
		(tag &&
			!b.subarray(0, 8).equals(
				createHash("sha256")
					.update("account:" + tag)
					.digest()
					.subarray(0, 8),
			))
	)
		throw Error("Unsupported account layout");
	return b;
}
const key = (b: Buffer, k: number) => bs58.encode(b.subarray(k, k + 32));
export async function snapshot(id: string, providers = { rpc, cg }) {
	address(id);
	const started = Date.now(),
		opts = { encoding: "base64", commitment: "confirmed" };
	const [first, market] = await Promise.all([
		providers.rpc("getAccountInfo", [id, opts]),
		providers.cg("networks/solana/pools/" + id),
	]);
	if (!Number.isSafeInteger(first?.context?.slot) || first.context.slot < 1)
		throw Error("Pool snapshot slot is invalid");
	const raw = unpack(first.value, CPMM, 637, "PoolState"),
		offsets = [8, 72, 104, 136, 168, 200],
		links = offsets.map((k) => key(raw, k));
	const all = await providers.rpc("getMultipleAccounts", [
		[id, ...links],
		{ ...opts, minContextSlot: first.context.slot },
	]);
	const [pool, config, v0, v1, lp, m0, m1] = all.value,
		b = unpack(pool, CPMM, 637, "PoolState"),
		c = unpack(config, CPMM, 236, "AmmConfig");
	if (
		offsets.some((k, i) => key(b, k) !== links[i]) ||
		key(b, 232) !== SPL ||
		key(b, 264) !== SPL ||
		b[329] & 6 ||
		b[390] ||
		b.readBigUInt64LE(373) > BigInt(Math.floor(Date.now() / 1000))
	)
		throw Error("Unsupported pool configuration");
	const mints = [links[4], links[5]],
		u = mints.indexOf(USDC),
		t = 1 - u;
	if (
		u < 0 ||
		market?.attributes?.address !== id ||
		!exactPair(market, mints[t])
	)
		throw Error("Pool pair does not reconcile");
	const decimals = [m0, m1, lp].map((v, i) => {
		const m = unpack(v, SPL, 82);
		if (m[45] !== 1 || m[44] !== b[[331, 332, 330][i]] || m[44] > 18 ||
			(i === 2 && (m.readUInt32LE(0) !== 1 || key(m, 4) !== AUTHORITY)))
			throw Error("Mint precision or state mismatch");
		return m[44];
	});
	const reserves = [v0, v1].map((v, i) => {
		const a = unpack(v, SPL, 165);
		if (a[108] !== 1 || key(a, 0) !== mints[i] || key(a, 32) !== AUTHORITY) throw Error("Invalid vault");
		return (
			a.readBigUInt64LE(64) -
			[341, 357, 397].reduce((sum, k) => sum + b.readBigUInt64LE(k + 8 * i), 0n)
		);
	});
	const orderedMints = [mints[t], USDC];
	const [activity, onchainMarks] = await Promise.all([
		providers.cg("networks/solana/pools/" + id + "/trades")
			.then((rows) => recentActivity(rows, mints[t], Date.now())),
		providers.cg("simple/networks/solana/token_price/" + orderedMints.join(","))
			.then((v) => v.attributes).catch(() => null),
	]);
	let marks = onchainMarks;
	let markSource = "CoinGecko onchain last trade";
	const freshMark = (value: unknown, time: unknown) => {
		const age = Date.now() / 1000 - Number(time), price = Number(value);
		return age >= 0 && age <= 300 && Number.isFinite(price) && price > 0 ? price : null;
	};
	if (mints.some(m => freshMark(marks?.token_prices?.[m], marks?.last_trade_timestamp?.[m]) === null)) {
		const prices = await providers.cg("simple/token_price/solana?contract_addresses="+orderedMints.join(",")+"&vs_currencies=usd&include_last_updated_at=true").catch(()=>null);
		if (mints.every(m => freshMark(prices?.[m]?.usd, prices?.[m]?.last_updated_at) !== null)) {
			marks = {
				token_prices:Object.fromEntries(mints.map(m=>[m,prices[m].usd])),
				last_trade_timestamp:Object.fromEntries(mints.map(m=>[m,prices[m].last_updated_at]))
			};
			markSource = "CoinGecko contract USD price, last updated";
		}
	}
	function mark(m: string) {
		return freshMark(marks?.token_prices?.[m], marks?.last_trade_timestamp?.[m]);
	}
	const slot = all.context.slot,
		tip = await providers.rpc("getSlot", [{ commitment: "confirmed" }]);
	if (
		!Number.isSafeInteger(slot) || !Number.isSafeInteger(tip) || slot < first.context.slot ||
		tip < slot || tip - slot > 64 ||
		Date.now() - started > 30000 ||
		reserves.some((x) => x <= 0n) ||
		decimals[u] !== 6
	)
		throw Error("Pool snapshot stale or inconsistent");
	const p: Pool = {
		x: reserves[t],
		y: reserves[u],
		s: b.readBigUInt64LE(333),
		lock: 100n,
		fee: c.readBigUInt64LE(12),
		protocol: c.readBigUInt64LE(20),
		fund: c.readBigUInt64LE(28),
		decimals: decimals[t],
		lpDecimals: decimals[2],
		tokenUsd: mark(mints[t]),
		usdcUsd: mark(USDC),
	};
	if (p.s <= p.lock || p.fee >= 1000000n || p.protocol + p.fund > 1000000n)
		throw Error("Unsupported pool fee or LP supply");
	return {
		p,
		evidence: {
			mode: "live",
			id,
			slot,
			mint: mints[t],
			lpMint: links[3],
			baseToken: market.relationships.base_token.data.id === "solana_" + mints[t],
			program: CPMM,
			commitment: "confirmed",
			quoteMint: USDC,
			tokenVault: links[1 + t],
			quoteVault: links[1 + u],
			markTimes: Object.fromEntries(orderedMints.map((mint) => {
				const timestamp = Number(marks?.last_trade_timestamp?.[mint]);
				return [mint, Number.isFinite(timestamp) && timestamp > 0 ? timestamp : null];
			})),
			markSource,
			fetched: new Date(started).toISOString(),
			activity,
		},
	};
}
export async function history(id: string, baseToken: boolean) {
	const cutoff = Math.floor(Date.now() / 3600000) * 3600;
	const d = await cg(
		"networks/solana/pools/" +
			address(id) +
			"/ohlcv/hour?aggregate=1&limit=168&currency=token&token=" +
			(baseToken ? "base" : "quote") +
			"&before_timestamp=" +
			cutoff,
	);
	const rows = new Map<number, number>(
		(d.attributes.ohlcv_list as number[][])
			.filter((r) => r[0] < cutoff && r[0] >= cutoff - 168 * 3600 && r[4] > 0)
			.map((r) => [r[0], r[4]]),
	);
	let count = 0,
		decline = 0;
	for (const [time, price] of rows) {
		const prior = rows.get(time - 3600);
		if (prior) {
			count++;
			decline = Math.max(decline, 1 - price / prior);
		}
	}
	return { count, decline: count >= 134 ? decline : null, ending: cutoff };
}
export async function compareSpotPools(selected: Awaited<ReturnType<typeof snapshot>>, policy: Policy) {
	if (amount(policy.lp, "LP") || amount(policy.burn, "redemption"))
		throw Error("Pool comparison requires a spot position");
	const candidates = await markets(selected.evidence.mint);
	const ids = [...new Set(candidates.map((candidate) => candidate.address))]
		.filter((id) => id !== selected.evidence.id).slice(0, 4);
	const views = await Promise.allSettled([Promise.resolve(selected), ...ids.map((id) => snapshot(id))]);
	const pools = views.flatMap((view) => {
		if (view.status !== "fulfilled") return [];
		const { p, evidence } = view.value;
		if (evidence.mint !== selected.evidence.mint || p.decimals !== selected.p.decimals ||
			Math.abs(evidence.slot - selected.evidence.slot) > 64) return [];
		const commonMarks = { ...p, tokenUsd: selected.p.tokenUsd, usdcUsd: selected.p.usdcUsd };
		try {
			const baseline = replay(commonMarks, policy, false), stress = replay(commonMarks, policy, true);
			return [{ id: evidence.id, slot: evidence.slot, baselineUsdc: baseline.cash,
				stressUsdc: stress.cash, referenceGapBps: stress.cost, latest: evidence.activity.latest }];
		} catch {
			return [];
		}
	}).sort((a, b) => {
		const diff = BigInt(b.stressUsdc) - BigInt(a.stressUsdc);
		return diff === 0n ? a.id.localeCompare(b.id) : diff > 0n ? 1 : -1;
	});
	return { examined: views.length, skipped: views.length - pools.length, pools };
}
function decimalAtomic(value: string | null, decimals: number) {
	if (!value) throw Error("Missing trade quantity");
	const [whole, fraction = ""] = value.split(".");
	if (/[1-9]/.test(fraction.slice(decimals))) throw Error("Trade quantity exceeds mint precision");
	return amount(String(BigInt(whole + fraction.slice(0, decimals).padEnd(decimals, "0"))), "trade quantity");
}
export async function reconcileRecentTrades(
	selected: Awaited<ReturnType<typeof snapshot>>,
	read = rpc,
) {
	const { p, evidence } = selected;
	const sample = await Promise.all(evidence.activity.sample.map(async (trade) => {
		try {
			const sellsToken = trade.fromMint === evidence.mint;
			const coinGeckoInput = decimalAtomic(trade.fromAmount, sellsToken ? p.decimals : 6);
			const coinGeckoOutput = decimalAtomic(trade.toAmount, sellsToken ? 6 : p.decimals);
			const tx = await read("getTransaction", [trade.signature, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 }]);
			const transaction = tx?.transaction;
			const instructions = transaction?.message?.instructions;
			if (!Number.isSafeInteger(tx?.slot) || tx.slot <= 0 || transaction?.signatures?.[0] !== trade.signature ||
				tx?.meta?.err !== null || !Array.isArray(instructions)) return null;
			const calls = instructions.filter((instruction) => instruction?.programId !== COMPUTE_BUDGET);
			if (calls.length !== 1 || calls[0].programId !== CPMM) return null;
			const { data, accounts } = calls[0];
			const raw = typeof data === "string" && data.length <= 34 ? bs58.decodeUnsafe(data) : undefined;
			const instruction = raw && Buffer.from(raw);
			const [fromVault, toVault] = sellsToken ? [evidence.tokenVault, evidence.quoteVault] : [evidence.quoteVault, evidence.tokenVault];
			if (!instruction || instruction.length !== 24 || !instruction.subarray(0, 8).equals(EXACT_INPUT) ||
				!Array.isArray(accounts) || accounts[1] !== AUTHORITY || accounts[3] !== evidence.id ||
				accounts[6] !== fromVault || accounts[7] !== toVault || accounts[8] !== SPL || accounts[9] !== SPL ||
				accounts[10] !== trade.fromMint || accounts[11] !== trade.toMint) return null;
			const keys = transaction.message.accountKeys;
			if (!Array.isArray(keys)) return null;
			const vaultDelta = (vault: string, mint: string) => {
				const index = keys.findIndex((key) => key?.pubkey === vault);
				const balance = (rows: any[]) => {
					const matches = rows.filter((row) => row?.accountIndex === index && row?.mint === mint && row?.owner === AUTHORITY && row?.programId === SPL);
					if (index < 0 || matches.length !== 1) throw Error("Ambiguous vault balance");
					return amount(matches[0].uiTokenAmount?.amount, "observed vault balance");
				};
				return balance(tx.meta.postTokenBalances) - balance(tx.meta.preTokenBalances);
			};
			const observedInput = vaultDelta(fromVault, trade.fromMint);
			const observedOutput = -vaultDelta(toVault, trade.toMint);
			if (observedInput <= 0n || observedInput !== instruction.readBigUInt64LE(8) || observedOutput <= 0n ||
				observedOutput < instruction.readBigUInt64LE(16)) return null;
			return { signature: trade.signature, timestamp: trade.timestamp, slot: tx.slot,
				fromMint: trade.fromMint, toMint: trade.toMint, coinGeckoInput: String(coinGeckoInput), coinGeckoOutput: String(coinGeckoOutput),
				observedInput: String(observedInput), observedOutput: String(observedOutput),
				inputDelta: String(observedInput - coinGeckoInput), outputDelta: String(observedOutput - coinGeckoOutput) };
		} catch {
			return null;
		}
	}));
	const observed = sample.filter((row) => row !== null);
	return { examined: sample.length, matched: observed.length, skipped: sample.length - observed.length, sample: observed };
}
export async function holdings(owner: string, id: string) {
	address(owner);
	const { evidence: e, p } = await snapshot(id);
	const res = await rpc("getTokenAccountsByOwner", [
		address(owner),
		{ programId: SPL },
		{ encoding: "jsonParsed", commitment: "confirmed", minContextSlot: e.slot },
	]);
	if (!Number.isSafeInteger(res?.context?.slot) || res.context.slot < e.slot || res.context.slot - e.slot > 64 || !Array.isArray(res.value))
		throw Error("Wallet and pool slot divergence");
	const balances: Record<string, bigint> = {
			[e.mint]: 0n,
			[USDC]: 0n,
			[e.lpMint]: 0n,
		},
		excluded: string[] = [];
	for (const item of res.value.slice(0, 128)) {
		const a = item?.account?.data?.parsed?.info;
		if (
			item?.account?.owner === SPL && a?.state === "initialized" && !a.delegate &&
			a.owner === owner &&
			Object.hasOwn(balances, a.mint)
		)
			balances[a.mint] = amount(String(balances[a.mint] + amount(a.tokenAmount?.amount, "wallet balance")), "wallet balance");
		else if (typeof a?.mint === "string" && a.mint.length <= 44) excluded.push(a.mint);
	}
	return {
		token: String(balances[e.mint]),
		cash: String(balances[USDC]),
		lp: String(balances[e.lpMint]),
		excluded,
		truncated: res.value.length > 128,
		slot: res.context.slot,
		tokenDecimals: p.decimals,
		lpDecimals: p.lpDecimals,
		scope: "Classic SPL accounts only. Native SOL and Token-2022 excluded.",
	};
}
