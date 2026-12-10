import type { Metadata } from "next";
import { currencies, type Currency } from "../../lib/coin-data";
import { CoinMarkets } from "./markets";

export const metadata: Metadata = {
	title: "Coin explorer · UnwindVector",
	description: "Browse and search live CoinGecko markets, track coins and explore their historical prices.",
	alternates: { canonical: "/coins" },
};

export default async function CoinsPage({ searchParams }: {
	searchParams: Promise<{ currency?: string }>;
}) {
	const { currency } = await searchParams;
	return <CoinMarkets initialCurrency={currencies.includes(currency as Currency) ? currency as Currency : "usd"} />;
}
