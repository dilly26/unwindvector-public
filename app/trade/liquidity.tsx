"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { type LiquidityPool, type LiquidityPosition, type TradeToken, type WalletActivity, displayAmount } from "../../lib/trade-data";
import { api } from "../client";

const dollars = new Intl.NumberFormat("en", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const percentage = new Intl.NumberFormat("en", { style: "percent", maximumSignificantDigits: 4 });
const cash = (value: number | null) => value === null ? "—" : value > 0 && value < 0.01 ? "Less than $0.01" : dollars.format(value);
const percent = (value: number | null) => value === null ? "—" : percentage.format(value);

function PoolPosition({ pool, owner }: { pool: LiquidityPool; owner: string }) {
	const [state, setState] = useState<{ position?: LiquidityPosition; error?: string; loading?: boolean }>({});
	async function read() {
		setState({ loading: true });
		try {
			setState({ position: await api("liquidity/position", { owner, mint: pool.lpMint }) });
		} catch {
			setState({ error: "Solana could not read the wallet’s LP position. Try again shortly." });
		}
	}
	const position = state.position;
	return <div className="lp-position" aria-live="polite">
		<button type="button" className="light" disabled={state.loading} onClick={read}>
			{state.loading ? "Reading position…" : position ? "Refresh my LP position" : "Check my LP position"}
		</button>
		{state.error && <p className="error">{state.error}</p>}
		{position && <dl className="lp-metrics">
			<div><dt>LP units in wallet</dt><dd>{displayAmount(position.units, position.decimals)}</dd></div>
			<div><dt>Share of minted LP supply</dt><dd>{percent(position.share)}</dd></div>
			<div><dt>Illustrative 24h fee share</dt><dd>{cash(pool.lpFees24h === null ? null : pool.lpFees24h * position.share)}</dd></div>
		</dl>}
		{position && <small>The estimate applies your current wallet share to the pool’s past 24-hour fees. It excludes staked LP and does not measure realized earnings.</small>}
	</div>;
}

export function LiquidityDesk({ input, output, owner }: { input: TradeToken; output: TradeToken; owner?: string }) {
	const [mode, setMode] = useState<"featured" | "pair">("featured");
	const [loaded, setLoaded] = useState(false);
	const [revision, setRevision] = useState(0);
	const [rows, setRows] = useState<LiquidityPool[]>([]);
	const [selected, setSelected] = useState("");
	const [status, setStatus] = useState("");
	const path = mode === "pair"
		? "liquidity/pools?" + new URLSearchParams({ first: input.mint, second: output.mint })
		: "liquidity/pools";
	useEffect(() => {
		if (!loaded) return;
		let active = true;
		setStatus("Loading Raydium pools…");
		setRows([]);
		api(path).then((pools: LiquidityPool[]) => {
			if (!active) return;
			setRows(pools);
			setStatus(pools.length ? "" : "No Raydium CPMM pool found in this view.");
		}).catch(() => {
			if (active) setStatus("Raydium pool data is temporarily unavailable. Use Refresh pools to try again.");
		});
		return () => { active = false; };
	}, [loaded, path, revision]);
	const pool = rows.find((item) => item.id === selected);
	return <section id="liquidity" className="trade-section" aria-labelledby="liquidity-heading">
		<h2 id="liquidity-heading">Liquidity pools</h2>
		<p>Compare Raydium CPMM pools by liquidity and the share of swap fees that stays in the pool. Connect on Raydium to deposit or withdraw.</p>
		<div className="liquidity-controls" role="group" aria-label="Find liquidity pools">
			<button className={loaded && mode === "featured" ? "" : "light"} type="button" aria-pressed={loaded && mode === "featured"}
				onClick={() => { setLoaded(true); setMode("featured"); }}>Explore pools</button>
			<button className={loaded && mode === "pair" ? "" : "light"} type="button" aria-pressed={loaded && mode === "pair"}
				onClick={() => { setLoaded(true); setMode("pair"); }}>Pools for {input.symbol.toUpperCase()} / {output.symbol.toUpperCase()}</button>
			{loaded && <button className="light" type="button" onClick={() => setRevision((version) => version + 1)}>Refresh pools</button>}
		</div>
		{status && <p role="status">{status}</p>}
		{rows.length > 0 && <div className="scroll">
			<table aria-label="Raydium CPMM pools">
				<thead><tr><th scope="col">Pool</th><th scope="col">Liquidity</th><th scope="col">24h volume</th><th scope="col">Swap fee</th><th scope="col">LP share of fee</th><th scope="col">Est. pool LP fees, 24h</th><th scope="col">Action</th></tr></thead>
				<tbody>{rows.map((item) => <tr key={item.id}>
					<th scope="row">{item.pair} <small>{item.id.slice(0, 6)}…</small></th>
					<td>{cash(item.tvl)}</td><td>{cash(item.volume24h)}</td><td>{percent(item.feeRate)}</td>
					<td>{percent(item.lpFeeShare)}</td><td>{cash(item.lpFees24h)}</td>
					<td><button className="light" type="button" aria-pressed={pool?.id === item.id} onClick={() => setSelected(item.id)}>Review</button></td>
				</tr>)}</tbody>
			</table>
		</div>}
		{pool && <div className="lp-review" key={pool.id}>
			<h3>{pool.pair}</h3>
			<p>Swap fees allocated to LPs stay in the pool reserves and are reflected in what LP tokens redeem. The amount varies with trading activity and your share of the pool.</p>
			<div className="liquidity-controls">
				<a className="light" target="_blank" rel="noreferrer" href={"https://raydium.io/liquidity/increase/?mode=add&pool_id=" + pool.id}>Add liquidity on Raydium ↗</a>
				<a href="https://raydium.io/portfolio/" target="_blank" rel="noreferrer">Manage or withdraw on Raydium ↗</a>
				{pool.usdcPair && <Link href={"/?pool=" + pool.id + "#planner"}>Preview an exit →</Link>}
				<a href={"https://explorer.solana.com/address/" + pool.id} target="_blank" rel="noreferrer">Pool on Solana Explorer ↗</a>
			</div>
			{owner ? <PoolPosition key={owner} pool={pool} owner={owner} /> : <p>Connect a wallet to check the LP units it holds in this pool.</p>}
		</div>}
		<p className="trade-source">Pool data by <a href="https://raydium.io/liquidity-pools/">Raydium</a></p>
	</section>;
}

export function WalletWatcher({ owner, swapSignature, network = "mainnet" }: {
	owner?: string; swapSignature?: string | null; network?: "mainnet" | "devnet";
}) {
	const cluster = network === "devnet" ? "?cluster=devnet" : "";
	const [watching, setWatching] = useState(false);
	const [refresh, setRefresh] = useState(0);
	const [rows, setRows] = useState<WalletActivity[] | null>(null);
	const [error, setError] = useState("");
	useEffect(() => {
		if (!owner || !watching) return;
		let active = true;
		let pending = false;
		async function load() {
			if (document.hidden || pending) return;
			pending = true;
			try {
				const activity = await api("wallets/activity", { owner, network });
				if (active) { setRows(activity); setError(""); }
			} catch {
				if (active) setError("Solana activity is temporarily unavailable.");
			} finally {
				pending = false;
			}
		}
		void load();
		const timer = setInterval(load, 30_000);
		document.addEventListener("visibilitychange", load);
		return () => { active = false; clearInterval(timer); document.removeEventListener("visibilitychange", load); };
	}, [owner, watching, refresh, swapSignature, network]);
	return <section id="wallet-activity" className="trade-section" aria-labelledby="activity-heading">
		<h2 id="activity-heading">Wallet activity</h2>
		{!owner ? <p>Connect a Solana wallet to watch its recent on-chain transactions.</p> : <>
			<div className="liquidity-controls">
				<button className="light" type="button" aria-pressed={watching} onClick={() => setWatching((value) => !value)}>
					{watching ? "Pause activity watcher" : "Watch wallet activity"}
				</button>
				{watching && <button className="light" type="button" onClick={() => setRefresh((version) => version + 1)}>Refresh activity</button>}
				<a href={"https://explorer.solana.com/address/" + owner + cluster} target="_blank" rel="noreferrer">Wallet on Solana Explorer ↗</a>
			</div>
			{watching && !rows && !error && <p role="status">Loading confirmed transactions…</p>}
			{error && <p role="status" className="error">{error}{rows?.length ? " Showing the last available activity." : ""}</p>}
			{rows && (rows.length ? <div className="scroll"><table aria-label="Recent wallet transactions">
				<thead><tr><th scope="col">Transaction</th><th scope="col">Status</th><th scope="col">Solana slot</th><th scope="col">Confirmed time</th></tr></thead>
				<tbody>{rows.map((row) => <tr key={row.signature}>
					<th scope="row"><a href={"https://explorer.solana.com/tx/" + row.signature + cluster} target="_blank" rel="noreferrer">{row.signature.slice(0, 10)}… ↗</a></th>
					<td>{row.failed ? "Failed" : "Confirmed"}</td><td>{row.slot}</td>
					<td>{row.timestamp === null ? "—" : new Date(row.timestamp * 1000).toLocaleString()}</td>
				</tr>)}</tbody>
			</table></div> : <p>No recent confirmed transactions.</p>)}
		</>}
	</section>;
}
