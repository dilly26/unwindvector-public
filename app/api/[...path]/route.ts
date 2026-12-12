import { networkInterfaces } from "node:os";
import { testPairs, testQuote } from "../../../lib/devnet-quotes";
import { amount, defaults, practice, replay, VERSION, type Policy } from "../../../lib/engine";
import { budget, compareSpotPools, reconcileRecentTrades, snapshot, markets, holdings, history, trendingMarkets, walletSummary } from "../../../lib/providers";
import { privateApi } from "../../../lib/private";
import { paperQuote } from "../../../lib/quote";
import { sealReceipt } from "../../../lib/receipt";
import { executeSwap, liveSwaps, prepareSwap, tradeTokens } from "../../../lib/swap";
import { devnetBalance, devnetRpc, liquidityPools, liquidityPosition, terminalRpc, walletActivity } from "../../../lib/solana-markets";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Context = { params: Promise<{ path: string[] }> };
const serialize = (v: unknown) =>
	JSON.stringify(v, (_, x) => (typeof x === "bigint" ? String(x) : x));
const isObject = (value: unknown): value is Record<string, unknown> =>
	value !== null && typeof value === "object" && !Array.isArray(value);
const policyKeys = Object.keys(defaults) as (keyof Policy)[];
const isLoopback = (hostname: string) => ["localhost", "127.0.0.1", "[::1]"].includes(hostname);

function validRequestOrigin(requested: string | null, url: URL, host: string | null) {
	const configured = process.env.APP_ORIGIN;
	if (configured && requested === configured) return true;
	if (process.env.NODE_ENV === "development" && requested) {
		const source = URL.parse(requested);
		const server = configured ? URL.parse(configured) : url;
		if (source && server && isLoopback(server.hostname) && source.origin === requested &&
			source.host === host && source.protocol === server.protocol && source.port === server.port) {
			if (isLoopback(source.hostname)) return true;
			if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(source.hostname))
				return Object.values(networkInterfaces()).some(entries =>
					entries?.some(entry => entry.family === "IPv4" && entry.address === source.hostname));
		}
	}
	if (!configured) return requested === url.origin && isLoopback(url.hostname);
	const local = URL.parse(configured);
	const origin = requested ? URL.parse(requested) : null;
	return Boolean(local && origin && local.origin === configured && origin.origin === requested &&
		isLoopback(local.hostname) && isLoopback(origin.hostname) && origin.host === host &&
		local.protocol === origin.protocol && local.port === origin.port);
}

function validPolicy(value: unknown): value is Policy {
	if (!isObject(value) || Object.keys(value).length !== policyKeys.length) return false;
	return policyKeys.every((key) => {
		const field = value[key];
		if (typeof defaults[key] === "boolean") return typeof field === "boolean";
		if (typeof defaults[key] === "number")
			return typeof field === "number" && Number.isInteger(field) && field >= 0 && field <= 10000;
		amount(field, key);
		return true;
	});
}

// Bound provider-facing traffic without trusting client IP headers.
let providerWindow = 0;
let providerCalls = 0;
let inFlight = 0;
const tradeQuota = async () => {
	if (process.env.DATABASE_URL) await budget("quote");
};
async function handle(req: Request, ctx: Context) {
	const path = (await ctx.params).path.join("/"),
		url = new URL(req.url);
	const reply = (v: unknown, status = 200, extra: Record<string, string> = {}) =>
		new Response(serialize(v), {
			status,
			headers: {
				"content-type": "application/json",
				"cache-control": "private, no-store",
				...extra,
			},
		});
	let providerSlot = false;
	try {
		let b: any = {};
		if (req.method !== "GET") {
			if (
				!validRequestOrigin(req.headers.get("origin"), url, req.headers.get("host")) ||
				req.headers.get("x-uv-request") !== "1"
			)
				return reply({ error: "Origin or request token invalid" }, 403);
			if (req.method === "POST") {
				if (req.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json")
					return reply({ error: "JSON required" }, 415);
				if (Number(req.headers.get("content-length")) > 65536)
					return reply({ error: "Input too large" }, 413);
				const reader = req.body?.getReader(),
					chunks = [];
				let length = 0;
				if (!reader) return reply({ error: "Body required" }, 400);
				while (true) {
					const r = await reader.read();
					if (r.done) break;
					length += r.value.length;
					if (length > 65536) {
						await reader.cancel();
						return reply({ error: "Input too large" }, 413);
					}
					chunks.push(r.value);
				}
				try {
					b = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
				} catch {
					return reply({ error: "Invalid JSON" }, 400);
				}
				if (!isObject(b)) return reply({ error: "JSON object required" }, 400);
			}
		}
		if ((path === "health" || path === "health/live") && req.method === "GET")
			return reply({ ok: true, version: VERSION });
		if (path === "settings" && req.method === "GET")
			return reply({
				pool: process.env.DATA_MODE === "live" ? process.env.LIVE_POOL_ADDRESS || "" : "",
				saving: process.env.ENABLE_PRIVATE_SAVES === "true",
				liveSwaps: liveSwaps(),
				livePreviewEnabled: process.env.DATA_MODE === "live" &&
					Boolean(process.env.COINGECKO_API_KEY && process.env.DATABASE_URL && process.env.SOLANA_RPC_URL),
				marketsEnabled: process.env.DATA_MODE === "live" && Boolean(process.env.COINGECKO_API_KEY && process.env.DATABASE_URL),
			});
		if (path === "rehearsals" && req.method === "POST") {
			if (!["practice", "live"].includes(b.mode) || !["Trade", "LP", "Treasury"].includes(b.role))
				throw Error("Choose a mode and role");
			if (Object.keys(b).some((key) => !["mode", "role", "pool", "policy", "history", "comparePools", "checkTrades"].includes(key)) ||
				(b.history !== undefined && typeof b.history !== "boolean") ||
				(b.checkTrades !== undefined && typeof b.checkTrades !== "boolean") ||
				(b.comparePools !== undefined && typeof b.comparePools !== "boolean") || !validPolicy(b.policy))
				return reply({ error: "Invalid preview inputs" }, 400);
		}
		if (req.method === "POST" && (path === "wallets/trading-summary" || path === "wallets/activity") &&
			b.network !== undefined && b.network !== "devnet" && b.network !== "mainnet")
			return reply({ error: "Select Mainnet or Devnet." }, 400);
		if ((req.method === "GET" && (path === "devnet/pairs" || path === "markets" || path === "markets/trending" || path.startsWith("pools/") ||
			path === "trade/tokens" || path === "liquidity/pools")) ||
			(req.method === "POST" && (path.startsWith("wallets/") || path === "quotes/paper" || path === "trade/order" ||
				path === "trade/execute" || path === "liquidity/position" || path === "devnet/quote" ||
				(path === "rehearsals" && b.mode === "live")))) {
			const window = Math.floor(Date.now() / 60_000);
			if (window !== providerWindow) {
				providerWindow = window;
				providerCalls = 0;
			}
			if (providerCalls >= 60 || inFlight >= 6)
				return reply({ error: "Live request limit reached. Try again shortly." }, 429,
					{ "retry-after": providerCalls >= 60 ? "60" : "3" });
			providerCalls++;
			inFlight++;
			providerSlot = true;
		}
		if (path === "devnet/pairs" && req.method === "GET") return reply(await testPairs());
		if (path === "devnet/quote" && req.method === "POST") return reply(await testQuote(b));
		if (path === "markets" && req.method === "GET")
			return reply(await markets(url.searchParams.get("mint") || ""));
		if (path === "markets/trending" && req.method === "GET")
			return reply(await trendingMarkets());
		if (path.startsWith("pools/") && req.method === "GET")
			return reply(await snapshot(path.slice(6)));
		if (path === "wallets/read" && req.method === "POST")
			return reply(await holdings(b.owner, b.pool));
		if (path === "wallets/summary" && req.method === "POST")
			return reply(await walletSummary(b.owner));
		if (path === "wallets/trading-summary" && req.method === "POST")
			return reply(b.network === "devnet" ? await devnetBalance(b.owner) : await walletSummary(b.owner, terminalRpc));
		if (path === "wallets/activity" && req.method === "POST")
			return reply(await walletActivity(b.owner, b.network === "devnet" ? devnetRpc : terminalRpc));
		if (path === "liquidity/pools" && req.method === "GET")
			return reply(await liquidityPools(url.searchParams.get("first"), url.searchParams.get("second")));
		if (path === "liquidity/position" && req.method === "POST")
			return reply(await liquidityPosition(b.owner, b.mint));
		if (path === "quotes/paper" && req.method === "POST")
			return reply(await paperQuote(b, fetch, tradeQuota));
		if (path === "trade/tokens" && req.method === "GET")
			return reply(await tradeTokens(url.searchParams.get("q") ?? "", tradeQuota));
		if (path === "trade/order" && req.method === "POST")
			return reply(await prepareSwap(b, fetch, tradeQuota));
		if (path === "trade/execute" && req.method === "POST")
			return reply(await executeSwap(b, fetch, tradeQuota));
		if (path === "rehearsals" && req.method === "POST") {
			const i = b.policy as Policy;
			const data =
				b.mode === "practice"
					? {
							p: practice,
							evidence: {
								mode: "practice",
								id: "illustrative-1100",
								slot: null,
							},
						}
					: await snapshot(b.pool);
			const { p, evidence } = data,
				baseline = replay(p, i, false),
				stress = replay(p, i, true);
			const comparison =
				b.role === "Trade"
					? [1n, 2n, 4n].map((div) => {
							const q = BigInt(i.token) / div;
							if (!q) return { token: String(q), verdict: "Below one atomic unit" };
							try {
								return { token: String(q), verdict: replay(p, { ...i, token: String(q) }, true).verdict };
							} catch (error) {
								if (error instanceof Error && error.message === "Sale is below one atomic unit of output")
									return { token: String(q), verdict: "Below one atomic unit of output" };
								throw error;
							}
						})
					: [];
			const historical =
				b.history && "baseToken" in evidence
					? await history(evidence.id, evidence.baseToken).catch(() => null)
					: null;
			const poolComparison = b.comparePools === true && b.role === "Trade" && "baseToken" in evidence
				? await compareSpotPools({ p, evidence }, i).catch(() => null)
				: null;
			const observedTrades = b.checkTrades === true && "baseToken" in evidence
				? await reconcileRecentTrades({ p, evidence })
				: null;
			const receipt = {
				version: VERSION,
				schema: 1,
				role: b.role,
				policy: i,
				pool: p,
				evidence,
				baseline,
				stress,
				comparison,
				history: historical,
				poolComparison,
				observedTrades,
				alternative:
					BigInt(i.burn) && BigInt(i.token) ? replay(p, i, true, true) : null,
			};
			return reply({
				...receipt,
				...sealReceipt(receipt),
			});
		}
		if (
			path.startsWith("auth/") ||
			path === "runs" ||
			path.startsWith("runs/")
		) {
			const r = await privateApi(path, req, b);
			r.headers.set("cache-control", "private, no-store");
			return r;
		}
		return reply({ error: "Unknown endpoint" }, 404);
	} catch (e) {
		const m = e instanceof Error ? e.message : "";
		if (m === "Service request budget reached") return reply({ error: m }, 429);
		if (/^(Jupiter|Raydium) request limit/.test(m)) return reply({ error: m }, 429, { "retry-after": "60" });
		const publicMessage =
			/^(Invalid atomic|Invalid saved receipt|Percentages|Insufficient inventory|Redemption is|Sale is|Reserve exceeds|Wallet balance exceeds|Wallet address is not|Wallet token-account response|Wallet contains too many|Live |Market provider|Market data|Service request budget reached|Solana |Unsupported |Pool |Mint precision|Invalid vault|Wallet and|Enter a valid|Database configuration|Choose a mode|Choose buy|Choose two different|Enter an amount|Enter 2 to 80|Slippage must|Jupiter |Raydium |The quote|The swap|Signature or)/.test(
				m,
			)
				? m
				: "Request could not be verified. Check the inputs and provider configuration.";
		return reply(
			{ error: publicMessage },
			/provider|unavailable|configuration required|budget reached/i.test(
				publicMessage,
			)
				? 503
				: 422,
		);
	} finally {
		if (providerSlot) inFlight--;
	}
}
export { handle as GET, handle as POST, handle as DELETE };
