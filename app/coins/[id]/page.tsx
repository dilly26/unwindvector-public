import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { coinId, currencies, type Currency } from "../../../lib/coin-data";
import { CoinProfile } from "../profile";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ currency?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { id } = await params;
	if (!coinId.test(id)) return {};
	return { title: id + " price and market data · UnwindVector", alternates: { canonical: "/coins/" + id } };
}

export default async function CoinPage({ params, searchParams }: Props) {
	const [{ id }, { currency }] = await Promise.all([params, searchParams]);
	if (!coinId.test(id)) notFound();
	return <CoinProfile key={id} id={id} initialCurrency={currencies.includes(currency as Currency) ? currency as Currency : "usd"} />;
}
