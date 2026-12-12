"use client";

import { useEffect, useState } from "react";
import type { TestPair } from "../../lib/devnet-quotes";
import { atomic, displayAmount } from "../../lib/trade-data";
import { api } from "../client";

const label = (asset: TestPair["input"]) => asset.symbol + " (" + asset.mint.slice(0, 5) + "…" + asset.mint.slice(-4) + ")";
type Estimate = { summary: string; minimum: string; expires: number };

export function DevnetDesk() {
	const [pairs, setPairs] = useState<TestPair[]>([]);
	const [index, select] = useState(0);
	const [reverse, flip] = useState(false);
	const [size, edit] = useState("0.001");
	const [quote, show] = useState<Estimate | null>(null);
	const [ledger, record] = useState<string[]>([]);
	const [busy, wait] = useState(false);
	const [error, report] = useState("");
	const pair = pairs[index];
	const input = reverse ? pair?.output : pair?.input;
	const output = reverse ? pair?.input : pair?.output;

	function reset() { show(null); report(""); }
	function expire() { show(null); report("Quote expired. Review a fresh quote."); }
	useEffect(() => {
		if (!quote) return;
		const timer = setTimeout(expire, Math.max(0, quote.expires - Date.now()));
		return () => clearTimeout(timer);
	}, [quote]);
	async function review(load: boolean) {
		reset();
		wait(true);
		try {
			if (load) {
				setPairs(await api("devnet/pairs"));
				select(0);
				flip(false);
				return;
			}
			const atomicAmount = atomic(size.trim(), input.decimals);
			const result = await api("devnet/quote", { inputMint: input.mint, outputMint: output.mint, atomicAmount });
			show({
				summary: displayAmount(atomicAmount, input.decimals) + " " + label(input) + " → " +
					displayAmount(result.output, output.decimals) + " " + label(output),
				minimum: displayAmount(result.minimum, output.decimals) + " " + label(output),
				expires: Date.now() + 30000,
			});
		} catch (e) { report(e instanceof Error ? e.message : "Unable to load Devnet prices."); }
		finally { wait(false); }
	}
	return <section aria-label="Devnet paper trading">
		<h2>Devnet paper trading</h2>
		<p>Use live Raydium test routes without a wallet. This session records estimates only. Balances stay unchanged.</p>
		<button type="button" disabled={busy} onClick={() => review(true)}>Load Devnet pairs</button>
		{pair && <div className="liquidity-controls">
			<label>Test pair<select disabled={busy} value={index} onChange={event => {
				reset(); select(Number(event.target.value)); flip(false);
			}}>{pairs.map((p, i) => <option key={p.input.mint + p.output.mint} value={i}>
				{label(p.input)} / {label(p.output)}
			</option>)}</select></label>
			<button type="button" className="light" disabled={busy} onClick={() => { reset(); flip(!reverse); }}>Reverse pair</button>
			<label>Test amount · {label(input)}<input inputMode="decimal" disabled={busy} value={size}
				onChange={event => { reset(); edit(event.target.value); }} /></label>
			<button type="button" disabled={busy} onClick={() => review(false)}>Review Devnet quote</button>
		</div>}
		{busy && <p role="status">Checking Raydium Devnet…</p>}
		{error && <p role="alert">{error}</p>}
		{quote && <div className="quote">
			<strong>{quote.summary}</strong>
			<p>Minimum output {quote.minimum} · 0.5% slippage · Valid for 30 seconds</p>
			<button type="button" onClick={() => {
				if (Date.now() >= quote.expires) return expire();
				record([quote.summary, ...ledger].slice(0, 20));
				reset();
			}}>Record paper trade</button>
		</div>}
		{ledger.length > 0 && <>
			<h3>Recent paper trades</h3>
			<p>Latest 20 estimates. Leaving Devnet or reloading clears this history.</p>
			<ol>{ledger.map((entry, i) => <li key={ledger.length - i}>{entry}</li>)}</ol>
			<button type="button" className="light" onClick={() => record([])}>Reset paper trades</button>
		</>}
	</section>;
}
