import {
	type CoinDetails, type CoinFeed, type CoinMarket, type CoinResult,
	type Currency, type PricePoint, chartRanges, coinId, currencies, maxPage,
	pageSize, watchlistLimit,
} from "./coin-data.ts";
import { address, budget, readJson } from "./providers.ts";
import { solMint } from "./trade-data.ts";

export class CoinFeedError extends Error {
	readonly status: number;
	readonly retryAfter?: number;

	constructor(message: string, status: number, retryAfter?: number) {
		super(message);
		this.status = status;
		this.retryAfter = retryAfter;
	}
}

const invalidResponse = () => new CoinFeedError("CoinGecko returned an unreadable response.", 502);
const record = (value: unknown): Record<string, unknown> =>
	value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const number = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : null;
const str = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
const iso = (value: unknown) => typeof value === "string" && Number.isFinite(Date.parse(value))
	? new Date(value).toISOString() : null;
const array = (value: unknown): unknown[] => {
	if (!Array.isArray(value)) throw invalidResponse();
	return value;
};
function httpsUrl(value: unknown, allowedHosts?: string[]) {
	try {
		const url = new URL(str(value, 2048));
		return url.protocol === "https:" && !url.username && !url.password &&
			(!allowedHosts || allowedHosts.includes(url.host)) ? url.href : null;
	} catch {
		return null;
	}
}
function identity(row: Record<string, unknown>, image: unknown): CoinResult | null {
	const id = typeof row.id === "string" ? row.id : "";
	const name = str(row.name, 160);
	if (!coinId.test(id) || !name) return null;
	return {
		id, name, symbol: str(row.symbol, 30), rank: number(row.market_cap_rank),
		image: httpsUrl(image, ["coin-images.coingecko.com", "assets.coingecko.com"]),
	};
}
function marketRows(body: unknown): CoinMarket[] {
	return array(body).slice(0, pageSize).flatMap((value) => {
		const row = record(value);
		const base = identity(row, row.image);
		return base ? [{
			...base, price: number(row.current_price), change: number(row.price_change_percentage_24h),
			cap: number(row.market_cap), volume: number(row.total_volume),
		}] : [];
	});
}
function details(body: unknown, id: string) {
	const coin = record(body);
	const base = identity(coin, record(coin.image).small);
	if (!base || base.id !== id) throw invalidResponse();
	const m = record(coin.market_data);
	const about = str(record(coin.description).en, 12000)
		.replace(/<\/(?:p|div|li)>|<br\s*\/?>/gi, " ")
		.replace(/<[^>]*>/g, "")
		.replace(/\s+/g, " ").trim();
	const excerpt = about.slice(0, 360);
	const sentenceEnd = excerpt.lastIndexOf(". ");
	const description = about.length <= 360 ? about : sentenceEnd >= 150
		? excerpt.slice(0, sentenceEnd + 1)
		: excerpt.slice(0, excerpt.lastIndexOf(" ") >= 150 ? excerpt.lastIndexOf(" ") : 360) + "…";
	const links = record(coin.links).homepage;
	const website = Array.isArray(links) ? links.map((link) => httpsUrl(link)).find(Boolean) ?? null : null;
	const categories = (Array.isArray(coin.categories) ? coin.categories : [])
		.map((category) => str(category, 100))
		.filter((category) => category && !/\bFTX\b/i.test(category))
		.slice(0, 4);
	let solanaMint: string | null = null;
	try { solanaMint = id === "solana" ? solMint : address(record(coin.platforms).solana); } catch {}
	return Object.fromEntries(currencies.map((currency): [Currency, CoinDetails] => {
		const metric = (key: string) => number(record(m[key])[currency]);
		return [currency, {
			...base, price: metric("current_price"), cap: metric("market_cap"), volume: metric("total_volume"),
			change: metric("price_change_percentage_24h_in_currency") ??
				(currency === "usd" ? number(m.price_change_percentage_24h) : null),
			high: metric("high_24h"), low: metric("low_24h"), ath: metric("ath"),
			fullyDiluted: metric("fully_diluted_valuation"), circulating: number(m.circulating_supply),
			total: number(m.total_supply), maximum: number(m.max_supply),
			updatedAt: iso(m.last_updated ?? coin.last_updated), description, website, categories, solanaMint,
		}];
	})) as Record<Currency, CoinDetails>;
}
function chartPoints(body: unknown): PricePoint[] {
	const prices = new Map<number, number>();
	for (const row of array(record(body).prices).slice(0, 3000)) {
		if (!Array.isArray(row)) continue;
		const time = number(row[0]);
		const price = number(row[1]);
		if (time !== null && time > 0 && time < 8.64e15 && price !== null && price >= 0) prices.set(time, price);
	}
	return [...prices.entries()].sort(([a], [b]) => a - b);
}

type Cached = { data: unknown; fetchedAt: string; saved: number };
const serviceUnavailable = "CoinGecko is temporarily unavailable. Try again shortly.";
const sourceLimit = "CoinGecko’s request limit has been reached. Try again later.";
const cacheLimit = 160;
const staleFor = 30 * 60_000;

export function createCoinExplorer(
	request = fetch,
	env: Record<string, string | undefined> = process.env,
	now = Date.now,
	reserve = budget,
) {
	const cache = new Map<string, Cached>();
	const pending = new Map<string, Promise<Cached>>();
	const errors = new Map<string, { error: CoinFeedError; until: number }>();
	let blockedUntil = 0;
	let minute = 0;
	let minuteCalls = 0;
	let month = "";
	let monthCalls = 0;

	async function upstream(path: string): Promise<unknown> {
		const pro = env.COINGECKO_API_KEY?.trim();
		const demo = env.COINGECKO_DEMO_API_KEY?.trim();
		const clock = now();
		if (blockedUntil > clock) throw new CoinFeedError(sourceLimit, 429, Math.ceil((blockedUntil - clock) / 1000));
		if (Math.floor(clock / 60_000) !== minute) {
			minute = Math.floor(clock / 60_000);
			minuteCalls = 0;
		}
		const period = new Date(clock).toISOString().slice(0, 7);
		if (period !== month) {
			month = period;
			monthCalls = 0;
		}
		if (minuteCalls >= (pro || demo ? 40 : 12) || (!pro && demo && monthCalls >= 9000))
			throw new CoinFeedError(sourceLimit, 429, 60);
		minuteCalls++;
		monthCalls++;
		if ((pro || demo) && env.DATABASE_URL) {
			try {
				await reserve(pro ? "market" : "coin-demo");
			} catch (error) {
				if (error instanceof Error && error.message === "Service request budget reached")
					throw new CoinFeedError(sourceLimit, 429, 60);
				throw new CoinFeedError("The CoinGecko request budget is temporarily unavailable.", 503);
			}
		}
		const host = pro ? "https://pro-api.coingecko.com" : "https://api.coingecko.com";
		const response = await request(host + "/api/v3/" + path, {
			headers: pro ? { "x-cg-pro-api-key": pro } : demo ? { "x-cg-demo-api-key": demo } : {},
			cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
		});
		if (response.ok) return readJson(response, invalidResponse().message);
		void response.body?.cancel().catch(() => {});
		if (response.status === 404) throw new CoinFeedError("Coin not found on CoinGecko.", 404);
		if (response.status === 429) {
			const seconds = Number(response.headers.get("retry-after")) || 60;
			const retry = Math.min(3600, Math.max(30, Math.ceil(seconds)));
			blockedUntil = now() + retry * 1000;
			throw new CoinFeedError(sourceLimit, 429, retry);
		}
		if (response.status === 401 || response.status === 403)
			throw new CoinFeedError("CoinGecko denied access. Check the server’s CoinGecko API configuration.", 503);
		throw new CoinFeedError(serviceUnavailable, 502);
	}

	async function load<T>(path: string, lifetime: number, project: (body: unknown) => T): Promise<CoinFeed<T>> {
		const previous = cache.get(path);
		const clock = now();
		const result = ({ data, fetchedAt }: Cached, stale: boolean) => ({ data: data as T, fetchedAt, stale });
		if (previous && clock - previous.saved < lifetime) return result(previous, false);
		try {
			const failure = errors.get(path);
			if (failure && failure.until > clock) throw failure.error;
			let work = pending.get(path);
			if (!work) {
				if (pending.size >= 6) throw new CoinFeedError(sourceLimit, 429, 3);
				work = (async () => {
					try {
						const data = project(await upstream(path));
						const saved = now();
						const entry = { data, fetchedAt: new Date(saved).toISOString(), saved };
						cache.delete(path);
						if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value!);
						cache.set(path, entry);
						errors.delete(path);
						return entry;
					} catch (error) {
						const safe = error instanceof CoinFeedError ? error : new CoinFeedError(serviceUnavailable, 502);
						if (errors.size >= cacheLimit) errors.delete(errors.keys().next().value!);
						errors.set(path, { error: safe, until: now() + (safe.status === 404 ? 120_000 : (safe.retryAfter ?? 15) * 1000) });
						throw safe;
					} finally {
						pending.delete(path);
					}
				})();
				pending.set(path, work);
			}
			return result(await work, false);
		} catch (error) {
			if (previous && clock - previous.saved < staleFor && error instanceof CoinFeedError && error.status !== 404)
				return result(previous, true);
			throw error;
		}
	}

	return {
		markets(currency: Currency, page: number, ids?: string[]) {
			const params = new URLSearchParams({
				vs_currency: currency, order: "market_cap_desc", per_page: String(pageSize), page: String(page),
			});
			if (ids) params.set("ids", [...new Set(ids)].sort().join(","));
			return load("coins/markets?" + params, 60_000, marketRows);
		},
		search(query: string) {
			return load("search?" + new URLSearchParams({ query }), 300_000, (body) =>
				array(record(body).coins).slice(0, 20).flatMap((value) => {
					const row = record(value);
					const match = identity(row, row.thumb);
					return match ? [match] : [];
				}));
		},
		async details(id: string, currency: Currency) {
			const parameters = "localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false";
			const feed = await load("coins/" + id + "?" + parameters, 60_000, (body) => details(body, id));
			return { ...feed, data: feed.data[currency] };
		},
		chart(id: string, currency: Currency, days: number) {
			const params = new URLSearchParams({ vs_currency: currency, days: String(days) });
			return load("coins/" + id + "/market_chart?" + params, 300_000, chartPoints);
		},
	};
}

const explorer = createCoinExplorer();
export function coinExplorerData(path: string[], params: URLSearchParams, source = explorer) {
	const currency = params.get("currency") ?? "usd";
	if (!currencies.some((value) => value === currency)) throw new CoinFeedError("Unsupported currency.", 400);
	const quote = currency as Currency;
	if (path.length === 1 && path[0] === "markets") {
		const page = params.get("page") ?? "1";
		const ids = params.get("ids")?.split(",");
		if (!/^[1-9]\d{0,2}$/.test(page) || Number(page) > maxPage ||
			(ids && (ids.length > watchlistLimit || page !== "1" || ids.some((id) => !coinId.test(id)))))
			throw new CoinFeedError("Invalid market page or coin IDs.", 400);
		return source.markets(quote, Number(page), ids);
	}
	if (path.length === 1 && path[0] === "search") {
		const query = params.get("q")?.trim().replace(/\s+/g, " ").toLowerCase() ?? "";
		if (query.length < 2 || query.length > 80) throw new CoinFeedError("Enter 2 to 80 characters to search.", 400);
		return source.search(query);
	}
	if (path[0] === "coins" && path.length >= 2) {
		const id = path[1];
		if (!coinId.test(id)) throw new CoinFeedError("Invalid CoinGecko coin ID.", 400);
		if (path.length === 2) return source.details(id, quote);
		if (path.length === 3 && path[2] === "chart") {
			const days = params.get("days") ?? "7";
			if (!chartRanges.some((range) => String(range) === days)) throw new CoinFeedError("Unsupported chart period.", 400);
			return source.chart(id, quote, Number(days));
		}
	}
	throw new CoinFeedError("Unknown coin explorer endpoint.", 404);
}
