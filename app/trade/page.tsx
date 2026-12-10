import type { Metadata } from "next";
import { address } from "../../lib/providers";
import TradeTerminal from "./terminal";
import "./trade.css";

export const metadata: Metadata = {
	title: "Solana token swaps · UnwindVector",
	description: "Explore and review swaps across Solana tokens using Jupiter routes.",
	alternates: { canonical: "/trade" },
};

export default async function TradePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
	const { token } = await searchParams;
	let mint: string | undefined;
	try { if (token) mint = address(token); } catch {}
	return <TradeTerminal key={mint} initialMint={mint} />;
}
