"use client";
import { useState, useEffect, useRef } from "react";
import { defaults } from "../lib/engine";
import { api } from "./client";
import dynamic from "next/dynamic";
import PrivateRuns from "./private-runs";
import { PositionBreakdown } from "./position-breakdown";
const ReserveScene = dynamic(() => import("./reserve-scene"), { ssr: false });
const roles = ["Trade", "LP", "Treasury"] as const;
type Role = (typeof roles)[number];
type Holdings = {
	token: string; lp: string; cash: string; slot: number; tokenDecimals: number;
	lpDecimals: number; scope: string; excluded: string[]; truncated: boolean;
};
const roleGuide = {
	Trade: ["Size a token sale", "Compare how much a direct sale returns with current and reduced pool liquidity."],
	LP: ["Plan an LP redemption", "See how many tokens and how much USDC your LP units release, then decide how much of the token balance to sell."],
	Treasury: ["Stress-test a cash target", "Combine existing USDC, an LP redemption and a token sale to see how much cash you can raise after costs."],
} satisfies Record<Role, [string, string]>;
const fmt = (n: number) =>
	n.toLocaleString("en-US", {
		minimumFractionDigits: 2,
		maximumFractionDigits: Math.abs(n) > 0 && Math.abs(n) < 0.01 ? 6 : 2,
	});
function atoms(v: string, d: number) {
	if (!/^\d+(\.\d+)?$/.test(v) || (v.split(".")[1]?.length || 0) > d)
		throw Error("Use a positive decimal amount within mint precision");
	const [a, b = ""] = v.split(".");
	return String(BigInt(a + b.padEnd(d, "0")));
}
function human(v: string, d: number) {
	const s = v.padStart(d + 1, "0");
	return d ? s.slice(0, -d) + "." + s.slice(-d) : s;
}
const initial = {
	token: "",
	cash: "0",
	lp: "",
	burn: "",
	floor: "",
	buffer: "0",
	earlier: "0",
	withdrawBps: "",
	sellBps: "100",
	cap: "",
	haircut: "0",
};
export default function Home() {
	const [role, R] = useState<Role>("Treasury"),
		[mode, M] = useState("practice"),
		[f, F] = useState(initial),
		[pool, P] = useState(""),
		[mint, Mint] = useState(""),
		[choices, C] = useState<any[]>([]),
		[wallet, W] = useState(""),
		[obs, O] = useState<Holdings | null>(null),
		[usd, U] = useState(false),
		[history, H] = useState(false),
		[comparePools, setComparePools] = useState(false),
		[checkTrades, setCheckTrades] = useState(false),
		[saving, S] = useState(false),
		[result, Q] = useState<any>(null),
		[prev, V] = useState<number | null>(null),
		[error, E] = useState(""),
		[busy, B] = useState(false),
		[scene, Scene] = useState(false);
	const [trending, setTrending] = useState<any[]>([]);
	const [marketError, setMarketError] = useState("");
	const [marketsEnabled, setMarketsEnabled] = useState<boolean | null>(null);
	const [livePreviewEnabled, setLivePreviewEnabled] = useState<boolean | null>(null);
	const [marketChecked, setMarketChecked] = useState<Date | null>(null);
	const panel = useRef<HTMLElement>(null),
		out = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const requestedPool = new URLSearchParams(window.location.search).get("pool");
		const linkedPool = requestedPool && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(requestedPool) ? requestedPool : "";
		if (linkedPool) {
			P(linkedPool);
			R("LP");
			M("live");
		}
		api("settings")
			.then((v) => {
				if (!linkedPool) P(current => current || v.pool || "");
				S(v.saving);
				setMarketsEnabled(v.marketsEnabled === true);
				setLivePreviewEnabled((v.livePreviewEnabled ?? v.marketsEnabled) === true);
			})
			.catch(() => {
				setMarketsEnabled(false);
				setMarketError("Could not check live pool availability.");
			});
	}, []);
	useEffect(() => {
		if (!marketsEnabled) return;
		let active = true;
		let pending = false;
		async function refresh() {
			if (document.hidden || pending) return;
			pending = true;
			try {
				const rows = await api("markets/trending");
				if (active) { setTrending(rows); setMarketChecked(new Date()); setMarketError(""); }
			} catch (error) {
				if (active) setMarketError(error instanceof Error ? error.message : "Market refresh failed.");
			} finally { pending = false; }
		}
		void refresh();
		const timer = setInterval(refresh, 60000);
		document.addEventListener("visibilitychange", refresh);
		return () => { active = false; clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
	}, [marketsEnabled]);
	function reset() {
		Q(null);
		E("");
		V(null);
		O(null);
		F({ ...initial });
		U(false);
		H(false);
		setComparePools(false);
		setCheckTrades(false);
	}
	function roleSelect(r: Role) {
		if (r === role) return;
		reset();
		R(r);
	}
	function edit(values: Partial<typeof initial>) {
		F((current) => ({ ...current, ...values }));
		Q(null);
		E("");
	}
	function open(m: string) {
		if (m !== mode) reset();
		M(m);
		panel.current?.scrollIntoView();
		panel.current?.focus({ preventScroll: true });
	}
	async function work(fn: () => Promise<void>) {
		E("");
		B(true);
		try {
			await fn();
		} catch (e) {
			Q(null);
			E(e instanceof Error ? e.message : "Request failed");
		} finally {
			B(false);
		}
	}
	async function run() {
		await work(async () => {
			const source = mode;
			const p =
				source === "live"
					? pool
						? (await api("pools/" + encodeURIComponent(pool))).p
						: (() => {
								throw Error(
									"Choose a verified live pool address or open the practice example.",
								);
							})()
					: { decimals: 6, lpDecimals: 6 };
			const inputs = { ...f, ...(role === "Trade" ? { lp: "0", burn: "0" } : {}) };
			const policy = { ...defaults, usdFloor: usd };
			for (const k of [
				"token",
				"cash",
				"lp",
				"burn",
				"earlier",
				"floor",
				"buffer",
			] as const)
				policy[k] = atoms(
					inputs[k],
					["lp", "burn"].includes(k)
						? p.lpDecimals
						: ["token", "earlier"].includes(k)
							? p.decimals
							: 6,
				);
			for (const k of ["withdrawBps", "sellBps", "cap", "haircut"] as const) {
				if (!/^\d+(\.\d{1,2})?$/.test(inputs[k]) || Number(inputs[k]) > 100)
					throw Error("Enter a percentage between 0 and 100, with up to two decimal places.");
				policy[k] = Math.round(Number(inputs[k]) * 100);
			}
			const v = await api("rehearsals", {
				mode: source, role, policy,
				...(source === "live" ? { pool, history, comparePools: role === "Trade" && comparePools, checkTrades } : {}),
			});
			V(result ? Number(result.stress.net) / 1e6 : null);
			Q(v);
			setTimeout(() => out.current?.scrollIntoView(), 30);
		});
	}
	const field = (key: keyof typeof f, label: string) => (
		<label>
			{label}
			<input
				inputMode="decimal"
				placeholder="Enter amount"
				value={f[key]}
				onChange={(e) => edit({ [key]: e.target.value })}
			/>
		</label>
	);
	return (
		<>
			<header>
				<a className="brand" href="#">
					<img src="/icon.png" width="32" height="32" alt="" />
					UnwindVector
				</a>
				<nav>
					<a href="/coins">Coin explorer</a>
					<a href="/trade">Trading terminal</a>
					<a href="#planner">Unwind Preview</a>
					<a href="#method">How to use</a>
				</nav>
				<span className="chain">
					<i />
					Solana
				</span>
			</header>
			<main>
				<section className="hero">
					<div>
						<p className="eyebrow">SOLANA EXIT PLANNER</p>
						<h1>
							See what you
							<br />
							<em>can cash out.</em>
						</h1>
						<p className="intro">
							Preview a token sale or liquidity withdrawal. See how much USDC
							you could receive when pool conditions change.
						</p>
						<div className="actions">
							<a className="light" href="/coins">Explore coin prices →</a>
							<button disabled={busy} onClick={() => open("live")}>
								Choose a live pool ↗
							</button>
							<a className="light" href="/trade">Open trading terminal →</a>
							<button
								className="light"
								disabled={busy}
								onClick={() => open("practice")}
							>
								Practice example →
							</button>
						</div>
					</div>
					<figure className="art" aria-hidden="true">
						<img src="/coins.webp" alt="" />
					</figure>
				</section>
				<section aria-labelledby="markets-heading">
					<div className="sectionhead">
						<div><p className="eyebrow">SOLANA MARKETS</p><h2 id="markets-heading">Explore live pools</h2></div>
						{marketsEnabled && <button className="light" onClick={async () => {
							setMarketError("");
							try { setTrending(await api("markets/trending")); setMarketChecked(new Date()); }
							catch (error) { setMarketError((error instanceof Error ? error.message : "Market data unavailable") + (trending.length ? " Previously shown values may be outdated." : "")); }
						}}>{trending.length ? "Refresh prices" : "Load markets"}</button>}
					</div>
					{marketsEnabled === null && <p role="status">Checking access to live pools…</p>}
					{marketsEnabled === false && <p>{marketError ? "Browse live markets using " : "CoinGecko pool discovery is disabled on this server. Browse live markets using "}<a href="/coins">Coin Explorer</a> or the <a href="/trade#liquidity">Raydium pool directory</a>.</p>}
					{marketsEnabled && <p>Discover trending Solana pools. Prices, 24-hour change, volume and reported reserves are supplied by CoinGecko. Select a pool to check whether it is supported.</p>}
					{marketChecked && <p>Last checked {marketChecked.toLocaleTimeString()}{marketsEnabled ? " · Refreshes every 60 seconds while this page is open" : ""}. Prices may change between updates.</p>}
					{marketError && <p role="alert" className="error">{marketError}</p>}
					{trending.length > 0 && <><div className="scroll"><table><thead><tr><th>Pool</th><th>Base price USD</th><th>24h change</th><th>24h volume USD</th><th>Reported reserves USD</th><th>24h buys / sells</th><th>Action</th></tr></thead><tbody>{trending.map(m => <tr key={m.address}><td>{m.name}</td><td>{m.priceUsd ?? "Unavailable"}</td><td>{m.change24h == null ? "Unavailable" : m.change24h + "%"}</td><td>{m.volume24hUsd == null ? "Unavailable" : fmt(Number(m.volume24hUsd))}</td><td>{m.reserveUsd == null ? "Unavailable" : fmt(Number(m.reserveUsd))}</td><td>{m.buys24h == null || m.sells24h == null ? "Unavailable" : m.buys24h + " / " + m.sells24h}</td><td><button disabled={busy} onClick={() => { reset(); P(m.address); M("live"); panel.current?.scrollIntoView(); }}>Select</button></td></tr>)}</tbody></table></div><p>Data by <a href="https://www.coingecko.com/">CoinGecko</a>. Values are market context and may change.</p></>}
				</section>
				<section id="planner" tabIndex={-1} ref={panel}>
					<div className="sectionhead">
						<div>
							<p className="eyebrow">POSITION WORKSPACE</p>
							<h2>Unwind Preview</h2>
						</div>
						<span className="chain">
							{mode === "practice"
								? "Synthetic practice pool"
								: "Live mainnet pool"}
						</span>
					</div>
					<fieldset disabled={busy}>
						<legend className="sr">Position configuration</legend>
						<div className="roles">
							{roles.map((r, j) => (
								<button
									key={r}
									aria-pressed={role === r}
									onClick={() => roleSelect(r)}
								>
									<span className="glyph">{["⇄", "◈", "▥"][j]}</span>
									<span>
										<b>
											{["Spot trader", "Liquidity provider", "Treasury"][j]}
										</b>
										<small>
											{
												[
													"Compare position sizes",
													"Redeem and convert LP",
													"Test a cash target",
												][j]
											}
										</small>
									</span>
								</button>
							))}
						</div>
						<form
							onSubmit={(e) => {
								e.preventDefault();
								void run();
							}}
						>
							<div className="formhead">
								<div><h3>{roleGuide[role][0]}</h3><p>{roleGuide[role][1]}</p></div>
								<select
									aria-label="Data source"
									value={mode}
									onChange={(e) => {
										reset();
										M(e.target.value);
									}}
								>
									<option value="practice">Practice example</option>
									<option value="live">Live pool</option>
								</select>
							</div>
							{mode === "practice" && <div className="position-practice">
								<p>Practice uses a fictional pool and a token priced at 1 USDC.</p>
								<button type="button" className="light" onClick={() => {
									U(false);
									const spot = role === "Trade";
									edit({ ...initial, token: spot ? "100" : "0", lp: spot ? "0" : "100", burn: spot ? "0" : "100", floor: spot ? "87" : "187", withdrawBps: "50", cap: "100" });
								}}>Load worked example</button>
							</div>}
							{mode === "live" && (
								<div className="live">
									{livePreviewEnabled === false && <p>Live Unwind Preview needs a configured Solana RPC, CoinGecko Pro and Postgres. Choose <button type="button" className="light" onClick={() => open("practice")}>Practice example</button> to run a preview here.</p>}
									<label>
										Solana Wallet
										<input
											value={wallet}
											onChange={(e) => {
												W(e.target.value);
												if (obs) edit({ token: "", lp: "", burn: "", cash: "0" });
												O(null);
											}}
										/>
									</label>
									<details>
										<summary>
											Choose a pool for the preview
										</summary>
										<label>
											Solana liquidity pool
											<input value={pool} onChange={(e) => { P(e.target.value); reset(); }} />
										</label>
										<label>
											Solana token mint
											<input
												value={mint}
												onChange={(e) => { Mint(e.target.value); C([]); }}
											/>
										</label>
										<button
											type="button"
											onClick={() =>
												work(async () => {
													const rows = await api(
														"markets?mint=" + encodeURIComponent(mint),
													);
													C(rows);
													if (!rows.length)
														throw Error("No direct USDC pools found");
												})
											}
										>
											Search pools
										</button>
										{choices.length > 0 && <p>Pool discovery by <a href="https://www.coingecko.com/">CoinGecko</a></p>}
										{choices.map((v) => (
											<button
												type="button"
												key={v.address}
												onClick={() => {
													P(v.address);
													reset();
												}}
											>
												{v.name} · {v.address}
											</button>
										))}
									</details>
										<button
											type="button"
											onClick={() =>
												work(async () => {
													const v = await api("wallets/read", {
														owner: wallet.trim(),
														pool,
													});
													O(v);
												})
											}
										>
											Read holdings
										</button>
									{obs && <div className="position-wallet">
										<div><strong>Wallet balances</strong>
											<p>{human(obs.token, obs.tokenDecimals)} tokens · {human(obs.lp, obs.lpDecimals)} LP units · {human(obs.cash, 6)} USDC</p>
											<small>Solana slot {obs.slot} · {obs.scope}{obs.truncated ? " Some accounts were outside the lookup limit." : ""}</small>
										</div>
										<button type="button" className="light" onClick={() => edit({
											token: human(obs.token, obs.tokenDecimals), cash: human(obs.cash, 6),
											...(role !== "Trade" ? { lp: human(obs.lp, obs.lpDecimals), burn: "0" } : {}),
										})}>Use wallet balances</button>
									</div>}
								</div>
							)}
							<div className="position-inputs">
								<fieldset className="position-group">
									<legend>{role === "Treasury" ? "Assets and starting cash" : "Position"}</legend>
									<div className="grid">
										{field("token", "Token holdings")}
										{role !== "Trade" && field("lp", "LP units held")}
										{role !== "Trade" && field("burn", "LP units to redeem")}
										{role === "Treasury" && field("cash", "Starting USDC")}
									</div>
									{role !== "Trade" && <button type="button" className="light position-small" disabled={!f.lp}
										onClick={() => edit({ burn: f.lp })}>Redeem full LP balance in preview</button>}
								</fieldset>
								<fieldset className="position-group">
									<legend>Cash target and stress limits</legend>
									<div className="grid">
										{field("floor", "Cash floor (" + (usd ? "USD" : "USDC") + ")")}
										{field("withdrawBps", "Outside LP withdrawal (%)")}
										{field("cap", "Maximum sale cost (%)")}
										{role === "Treasury" && field("buffer", "Cost buffer (USDC)")}
									</div>
									{role === "Treasury" && <label className="position-currency"><input type="checkbox" checked={usd}
										onChange={(e) => { U(e.target.checked); Q(null); }} /> Use a USD-equivalent floor</label>}
								</fieldset>
							</div>
							<p>Enter zero when a field does not apply. Sale cost is the percentage difference between the tokens’ reference value and the modeled sale proceeds. The receipt shows the inputs and calculation for each scenario.</p>
							<details>
								<summary>Advanced assumptions</summary>
								<p>The preview sells all available tokens by default. Adjust the sale share or add an earlier outside sale and a USDC haircut.</p>
								<div className="grid">
									{role !== "Treasury" && field("cash", "Starting USDC")}
									{field("sellBps", "Share of tokens to sell (%)")}
									{field("earlier", "Earlier outside sale (tokens)")}
									{role !== "Treasury" && field("buffer", "Cost buffer (USDC)")}
									{field("haircut", "Stress USDC/USD haircut (%)")}
								</div>
								{role !== "Treasury" && <label>
									<input
										type="checkbox"
										checked={usd}
									onChange={(e) => { U(e.target.checked); Q(null); }}
									/>{" "}
									Use a USD-equivalent floor
								</label>}
								{mode === "live" && (
									<label>
										<input
											type="checkbox"
											checked={history}
										onChange={(e) => { H(e.target.checked); Q(null); }}
										/>{" "}
										Compare 168 hours of pool history
									</label>
								)}
								{mode === "live" && role === "Trade" && (
									<label><input type="checkbox" checked={comparePools} onChange={(event) => { setComparePools(event.target.checked); Q(null); }} /> Compare verified pools for this token</label>
								)}
								{mode === "live" && <label><input type="checkbox" checked={checkTrades} onChange={(event) => { setCheckTrades(event.target.checked); Q(null); }} /> Check recent trade amounts against Solana</label>}
							</details>
							<div className="formfoot">
								<span>Values entered by you</span>
							<button>{busy ? "Working…" : "Run preview →"}</button>
							</div>
						</form>
					</fieldset>
					{error && (
						<p role="alert" className="error">
							{error}
						</p>
					)}
				</section>
				{result && (
					<div ref={out} className="results">
						<p className="sr-only" role="status">Preview complete. Stressed cash after buffer is {fmt(Number(result.stress.net) / 1e6)} USDC.</p>
						<p className="eyebrow">
							{result.evidence.mode.toUpperCase()} RECEIPT · {result.role}
						</p>
						<h2>Exit comparison</h2>
						{result.evidence.mode === "live" && <p>Reference prices and market data by <a href="https://www.coingecko.com/">CoinGecko</a>.</p>}
						<div className="cards">
							{(["baseline", "stress"] as const).map((k) => {
								const r = result[k];
								return (
									<article key={k} className={k}>
										<h3>
											{k === "stress" ? "Stressed pool" : "Baseline pool"}
										</h3>
										<strong>{fmt(Number(r.net) / 1e6)}</strong> USDC after
										buffer
										<p>
											{r.verdict} ·{" "}
											{r.delta === null
												? "Missing mark"
												: (r.delta < 0 ? "Short by " : "Cushion of ") +
													fmt(Math.abs(r.delta)) +
													" " +
													(result.policy.usdFloor ? "USD" : "USDC")}
										</p>
										<small>
											Sale cost{" "}
											{r.cost === null ? "unavailable" : fmt(r.cost) + " bps"}
										</small>
									</article>
								);
							})}
						</div>
						<PositionBreakdown receipt={result} />
						{result.poolComparison && <section>
							<h3>{result.poolComparison.pools.length} verified {result.poolComparison.pools.length === 1 ? "pool" : "pools"}</h3>
							<p>{result.poolComparison.examined} candidates checked. {result.poolComparison.skipped} excluded. Cash after buffer is modeled in USDC.</p>
							{result.poolComparison.pools.length > 1 && <div className="scroll"><table>
								<thead><tr><th>Pool</th><th>Baseline</th><th>Stress</th><th>Sale cost</th><th>Latest trade (UTC)</th></tr></thead>
								<tbody>{result.poolComparison.pools.map((row: any, index: number) => <tr key={row.id}>
									<td><a title={row.id} href={`https://explorer.solana.com/address/${row.id}`}>{row.id.slice(0, 8)}…</a>{index === 0 && <small> Best modeled exit</small>}</td>
									<td>{fmt(Number(row.baselineUsdc) / 1e6)}</td><td>{fmt(Number(row.stressUsdc) / 1e6)}</td>
									<td>{row.referenceGapBps === null ? "Unavailable" : `${fmt(row.referenceGapBps)} bps`}</td><td>{row.latest}</td>
								</tr>)}</tbody>
							</table></div>}
						</section>}
						{prev !== null && (
							<p>
								Change from previous stressed run:{" "}
								{fmt(Number(result.stress.net) / 1e6 - prev)} USDC
							</p>
						)}
						{result.comparison?.length > 0 && (
							<p>
								Largest tested size within limits:{" "}
								{result.comparison.find(
									(a: any) => a.verdict === "Conditions met",
								)
									? human(
											result.comparison.find(
												(a: any) => a.verdict === "Conditions met",
											).token,
											result.pool.decimals,
										) + " tokens"
									: "none"}
								. Tested sizes ·{" "}
								{result.comparison
									.map(
										(a: any) =>
											human(a.token, result.pool.decimals) +
											" tokens: " +
											a.verdict,
									)
									.join(" / ")}
							</p>
						)}
						{result.alternative && (
							<p>
								Selling existing holdings before LP redemption yields{" "}
								{fmt(Number(result.alternative.net) / 1e6)} USDC under stress.
							</p>
						)}
						<details open>
							<summary>Action ledger</summary>
							<div className="scroll">
								<table>
									<thead>
										<tr>
											<th>Scenario / step</th>
											<th>Token reserve</th>
											<th>USDC reserve</th>
											<th>Your USDC</th>
										</tr>
									</thead>
									<tbody>
										{["baseline", "stress"].flatMap((k) =>
											result[k].ledger.map((l: any, j: number) => (
												<tr key={k + j}>
													<td>
														<small>{k}</small> {l.step}
													</td>
													<td>
														{fmt(
															Number(l.after.x) / 10 ** result.pool.decimals,
														)}
													</td>
													<td>{fmt(Number(l.after.y) / 1e6)}</td>
													<td>{fmt(Number(l.after.usdc) / 1e6)}</td>
												</tr>
											)),
										)}
									</tbody>
								</table>
							</div>
						</details>
						<details>
							<summary>View calculation & source evidence</summary>
							{result.baseline.calculation && result.stress.calculation && <>
								<p>Reference value = tokens sold × (token USD price ÷ USDC USD price) × the modeled price multiplier from the earlier outside sale. Sale cost = (1 − sale proceeds ÷ reference value) × 100%.</p>
								<div className="scroll"><table aria-label="Sale reference calculation">
									<thead><tr><th>Scenario</th><th>Tokens sold</th><th>Reference per token (USDC)</th><th>Reference value (USDC)</th><th>Sale proceeds (USDC)</th><th>Sale cost</th></tr></thead>
									<tbody>{(["baseline", "stress"] as const).map(key => {
										const scenario = result[key], math = scenario.calculation, reference = math.referenceUsdcAtomic;
										return <tr key={key}>
											<td>{key === "baseline" ? "Baseline" : "Stress"}</td>
											<td>{human(math.tokenSoldAtomic, result.pool.decimals)}</td>
											<td>{scenario.mark === null ? "Unavailable" : fmt(scenario.mark)}</td>
											<td>{reference === null ? "Unavailable" : fmt(Number(reference.numerator) / Number(reference.denominator) / 1e6)}</td>
											<td>{human(math.saleProceedsUsdcAtomic, 6)}</td>
											<td>{scenario.cost === null ? "Unavailable" : fmt(scenario.cost / 100) + "%"}</td>
										</tr>;
									})}</tbody>
								</table></div>
								<p>The receipt JSON includes the exact fractions used for the reference value and limit checks.</p>
							</>}
							<p>
								Network, priority and account costs are unknown. Cash includes
								the entered cost buffer. Fee and balance records below use
								atomic units.
							</p>
							{result.evidence.mode === "live" && (
								<p>
									<a
										href={
											"https://explorer.solana.com/address/" +
											result.evidence.id
										}
									>
										Solana pool account
									</a>{" "}
									·{" "}
									<a href="https://www.coingecko.com/">
										Market data by CoinGecko
									</a>
								</p>
							)}
							{history && (
								<p>
									Historical coverage {result.history?.count ?? 0}/167 adjacent
									hours.{" "}
									{result.history?.decline == null
										? "Evidence incomplete"
										: "Largest hourly decline " +
											fmt(result.history.decline * 100) +
											"% versus scenario move " +
											fmt((1 - result.stress.shock) * 100) +
											"%"}
								</p>
							)}
							{result.evidence.activity && <p>CoinGecko returned {result.evidence.activity.count} matching trades in its 24-hour response. Latest trade at <time dateTime={result.evidence.activity.latest}>{result.evidence.activity.latest}</time>.</p>}
							{result.observedTrades && <section>
								<h3>Observed trade reconciliation</h3>
								<p>{result.observedTrades.matched} of {result.observedTrades.examined} trades matched to direct swaps. {result.observedTrades.skipped} skipped because the transaction or exact vault movements could not be verified. Deltas compare observed Solana amounts with reported CoinGecko amounts in atomic units. This sample measures agreement between the sources.</p>
								{result.observedTrades.matched > 0 && <ul>{result.observedTrades.sample.map((trade: any) => <li key={trade.signature}>
									<a href={`https://explorer.solana.com/tx/${trade.signature}`}>{trade.timestamp}</a> · Slot {trade.slot} · Input delta {trade.inputDelta} · Output delta {trade.outputDelta}
								</li>)}</ul>}
							</section>}
							<pre>{JSON.stringify(result, null, 2)}</pre>
						</details>
						<button className="light" onClick={() => window.print()}>
							Print receipt
						</button>{" "}
						<button className="light" onClick={() => Scene(!scene)}>
							Reserve diagram
						</button>
						{scene && <Reserve result={result} />}
					</div>
				)}
				{saving && <PrivateRuns receipt={result} reopen={Q} />}
				<section id="method">
					<p className="eyebrow">GETTING STARTED</p>
					<h2>How to use the calculator</h2>
					<div className="method">
						<p>
							<b>1. Choose a pool.</b> Select a live pool or use the fictional practice pool to learn how the calculation works.
						</p>
						<p>
							<b>2. Enter your amounts.</b> Add your token or LP holdings, the amount you want to redeem, and your cash target. Set the pool withdrawal and cost limits you want to test.
						</p>
						<p>
							<b>3. Compare the results.</b> See the estimated cash under current and reduced-liquidity conditions. Open the calculation to review the assumptions, fees and sources.
						</p>
					</div>
					<p>Review the cash comparison, fees and source times to decide what to do next.</p>
				</section>
			</main>
			<footer>
				UnwindVector <span>Solana · Exit previews</span>
			</footer>
		</>
	);
}
function Reserve({ result }: { result: any }) {
	return (
		<figure>
			<figcaption>Remaining USDC reserves</figcaption>
			<ReserveScene
				baseline={
					Number(result.baseline.ledger.at(-1)?.after.y ?? result.pool.y) /
					Number(result.pool.y)
				}
				stress={
					Number(result.stress.ledger.at(-1)?.after.y ?? result.pool.y) /
					Number(result.pool.y)
				}
			/>
			{["baseline", "stress"].map((k) => (
				<label key={k}>
					{k}{" "}
					<meter
						min="0"
						max={Number(result.pool.y)}
						value={Number(result[k].ledger.at(-1)?.after.y ?? result.pool.y)}
					/>
				</label>
			))}
		</figure>
	);
}
