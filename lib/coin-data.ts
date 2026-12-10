export const currencies = ["usd", "eur", "inr"] as const;
export const chartRanges = [1, 7, 30, 90, 365] as const;
export const pageSize = 25;
export const maxPage = 100;
export const watchlistLimit = 25;
export const coinId = /^[a-z0-9][a-z0-9._-]{0,119}$/;

export type Currency = (typeof currencies)[number];
export type CoinResult = {
	id: string;
	name: string;
	symbol: string;
	image: string | null;
	rank: number | null;
};
export type CoinMarket = CoinResult & {
	price: number | null;
	change: number | null;
	cap: number | null;
	volume: number | null;
};
export type CoinDetails = CoinMarket & {
	fullyDiluted: number | null;
	circulating: number | null;
	total: number | null;
	maximum: number | null;
	high: number | null;
	low: number | null;
	ath: number | null;
	updatedAt: string | null;
	description: string;
	website: string | null;
	categories: string[];
	solanaMint: string | null;
};
export type PricePoint = [timestamp: number, price: number];
export type CoinFeed<T> = { data: T; fetchedAt: string; stale: boolean };
