"use client";

import { getWallets } from "@wallet-standard/app";
import type { Wallet, WalletAccount } from "@wallet-standard/base";
import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import {
	type SwapOrder, type SwapQuote, type SwapResult, type TradeToken,
	atomic, defaultTokens, devnet, displayAmount, mainnet, usdcMint, type SolanaNetwork,
} from "../../lib/trade-data";
import { api } from "../client";
import { LiquidityDesk, WalletWatcher } from "./liquidity";
import { DevnetDesk } from "./devnet-desk";

type Side = "input" | "output";
type Connection = { wallet: Wallet; account: WalletAccount };
type Connect = { connect: () => Promise<{ accounts: readonly WalletAccount[] }> };
type Sign = { signTransaction: (input: { account: WalletAccount; chain: string; transaction: Uint8Array }) =>
	Promise<readonly { signedTransaction: Uint8Array }[]> };
type Events = { on: (name: "change", listener: (change: { accounts?: readonly WalletAccount[] }) => void) => () => void };
type Balance = {
	solLamports: string;
	usdcAtomic?: string;
	tokens?: { mint: string; amount: string; decimals: number; program: "SPL" | "Token-2022" }[];
	tokensPartial?: boolean;
};
const readableAccount = (account: WalletAccount, chain: typeof mainnet | typeof devnet) =>
	account.chains.includes(chain) ||
	(chain === devnet && account.chains.includes(mainnet));
const errorText = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback;
const ticker = (value: TradeToken) => value.symbol.toUpperCase();
const shortMint = (mint: string) => mint.slice(0, 5) + "…" + mint.slice(-5);

function TokenPicker({ current, other, onSelect }: { current: TradeToken; other: string; onSelect: (token: TradeToken) => void }) {
	const [input, setInput] = useState("");
	const [search, setSearch] = useState({ query: "" });
	const [rows, setRows] = useState<TradeToken[]>([]);
	const [status, setStatus] = useState("Loading Solana tokens…");
	useEffect(() => {
		let active = true;
		const query = search.query;
		setStatus("Loading Solana tokens…");
		setRows([]);
		api("trade/tokens" + (query ? "?" + new URLSearchParams({ q: query }) : "")).then((tokens: TradeToken[]) => {
			if (!active) return;
			setRows(tokens);
			setStatus(tokens.length ? "" : "No tokens found for this search.");
		}).catch((error) => {
			if (active) setStatus(errorText(error, "Token search is temporarily unavailable."));
		});
		return () => { active = false; };
	}, [search]);
	const choices = [...new Map((search.query ? rows : [...defaultTokens, ...rows]).map((token) => [token.mint, token])).values()];
	return <div className="token-picker">
		<form className="token-search" onSubmit={(event) => {
			event.preventDefault();
			const query = input.trim();
			if (!query || query.length >= 2) setSearch({ query });
		}}>
			<label>Find by name, symbol or mint
				<input type="search" minLength={2} maxLength={80} value={input} onChange={(event) => setInput(event.target.value)} />
			</label>
			<button type="submit" className="light">Find token</button>
		</form>
		{status && <p className="token-status" role="status">{status}</p>}
		<ul aria-label={search.query ? "Matching Solana tokens" : "Popular Solana tokens"}>
			{choices.map((token) => <li key={token.mint}>
				<button className="token-option" type="button" disabled={token.mint === other}
					aria-current={token.mint === current.mint ? "true" : undefined}
					onClick={() => onSelect(token)}>
					<span><strong>{ticker(token)}</strong> <small>{token.name}</small></span>
					<small>{token.verified ? "Verified · " : ""}{shortMint(token.mint)}</small>
				</button>
			</li>)}
		</ul>
	</div>;
}

export default function TradeTerminal({ initialMint }: { initialMint?: string }) {
	const [input, setInput] = useState(defaultTokens[1]);
	const [output, setOutput] = useState(defaultTokens[0]);
	const [picker, setPicker] = useState<Side | null>(null);
	const [mode, setMode] = useState<"paper" | "live">("paper");
	const [enabled, setEnabled] = useState(false);
	const [value, setValue] = useState("10");
	const [slippage, setSlippage] = useState("0.5");
	const [quote, setQuote] = useState<SwapQuote | SwapOrder | null>(null);
	const [message, setMessage] = useState("");
	const [pending, setPending] = useState<"quote" | "sign" | "execute" | null>(null);
	const [wallets, setWallets] = useState<readonly Wallet[]>([]);
	const [network, setNetwork] = useState<SolanaNetwork>("mainnet");
	const [choosingWallet, setChoosingWallet] = useState(false);
	const [connection, setConnection] = useState<Connection | null>(null);
	const [connecting, setConnecting] = useState(false);
	const [now, setNow] = useState(0);
	const [balances, setBalances] = useState<Balance | null>(null);
	const [balanceFailed, setBalanceFailed] = useState(false);
	const [refresh, setRefresh] = useState(0);
	const [watchOnly, setWatchOnly] = useState("");
	const owner = connection?.account.address || (network === "devnet" ? watchOnly : "");
	const [result, setResult] = useState<{ swap: SwapResult; received: TradeToken } | null>(null);
	const currentConnection = useRef<Connection | null>(null);
	const pairEdited = useRef(false);
	const busy = pending !== null;
	const chain = network === "devnet" ? devnet : mainnet;
	const networkLabel = network === "devnet" ? "Devnet" : "Mainnet";
	const availableWallets = wallets.filter((wallet) => wallet.chains.includes(chain));

	useEffect(() => {
		const registry = getWallets();
		const update = () => setWallets(registry.get().filter((wallet) =>
			"standard:connect" in wallet.features && wallet.chains.some((value) => value.startsWith("solana:"))));
		update();
		const offRegister = registry.on("register", update);
		const offUnregister = registry.on("unregister", update);
		return () => { offRegister(); offUnregister(); };
	}, []);
	useEffect(() => {
		let active = true;
		api("settings").then((settings) => { if (active) setEnabled(settings.liveSwaps === true); }).catch(() => {});
		if (initialMint) {
			const preset = defaultTokens.find((token) => token.mint === initialMint);
			const initial = preset ? Promise.resolve([preset]) : api("trade/tokens?" + new URLSearchParams({ q: initialMint }));
			initial.then((tokens: TradeToken[]) => {
				const match = tokens.find((token) => token.mint === initialMint);
				if (!active || pairEdited.current) return;
				if (!match) { setMessage("Jupiter could not find that Solana token."); return; }
				if (match.mint === usdcMint) setInput(defaultTokens[0]);
				setOutput(match);
			}).catch((error) => { if (active && !pairEdited.current) setMessage(errorText(error, "Token selection is unavailable.")); });
		}
		return () => { active = false; };
	}, [initialMint]);
	useEffect(() => {
		if (!quote) return;
		const tick = () => setNow(Date.now());
		tick();
		const timer = setInterval(tick, 300);
		return () => clearInterval(timer);
	}, [quote]);
	useEffect(() => {
		setBalances(null);
		setBalanceFailed(false);
		if (!owner) return;
		let active = true;
		api("wallets/trading-summary", { owner, network }).then((value: Balance) => {
			if (active) setBalances(value);
		}).catch(() => { if (active) setBalanceFailed(true); });
		return () => { active = false; };
	}, [owner, network, refresh]);
	useEffect(() => {
		if (!connection) return;
		const events = connection.wallet.features["standard:events"] as Events | undefined;
		const unsubscribe = events?.on("change", ({ accounts }) => {
			if (!accounts || accounts.some((account) => account.address === connection.account.address && readableAccount(account, chain))) return;
			currentConnection.current = null;
			setConnection(null);
			setResult(null);
			setBalances(null);
			setQuote(null);
			setMessage("Wallet account changed. Reconnect to continue.");
		});
		return () => unsubscribe?.();
	}, [connection, chain]);

	const expiry = quote && ("expiresAt" in quote ? quote.expiresAt
		: Math.min(Date.parse(quote.fetchedAt) + 15_000, quote.providerExpiry ? Date.parse(quote.providerExpiry) : Infinity));
	const expired = Boolean(expiry && now >= expiry);
	const supportsSigning = Boolean(connection && "solana:signTransaction" in connection.wallet.features &&
		connection.account.features.includes("solana:signTransaction"));

	function clearReview() { setQuote(null); setMessage(""); }
	function pick(side: Side, token: TradeToken) {
		pairEdited.current = true;
		if (side === "input") setInput(token);
		else setOutput(token);
		setPicker(null);
		clearReview();
	}
	function flip() {
		pairEdited.current = true;
		setInput(output); setOutput(input); setPicker(null); clearReview();
	}
	async function connect(wallet: Wallet) {
		setConnecting(true);
		setMessage("");
		try {
			const accounts = await (wallet.features["standard:connect"] as Connect).connect();
			const account = accounts.accounts.find((item) => item.chains.includes(chain)) ??
				accounts.accounts.find((item) => readableAccount(item, chain));
			if (!account) throw Error("Select a " + networkLabel + " account in your wallet.");
			const active = { wallet, account };
			currentConnection.current = active;
			setWatchOnly("");
			setBalances(null);
			setRefresh(version => version + 1);
			setConnection(active);
			setChoosingWallet(false);
		} catch (error) { setMessage(errorText(error, "Wallet connection failed.")); }
		finally { setConnecting(false); }
	}
	async function disconnect() {
		const previous = currentConnection.current;
		currentConnection.current = null;
		setConnection(null); setBalances(null); setResult(null); clearReview();
		const feature = previous?.wallet.features["standard:disconnect"] as { disconnect: () => Promise<void> } | undefined;
		try { await feature?.disconnect(); } catch { setMessage("The extension could not complete disconnect."); }
	}
	async function requestQuote(event: FormEvent) {
		event.preventDefault();
		if (network !== "mainnet") return;
		const active = currentConnection.current;
		clearReview();
		setResult(null);
		setPicker(null);
		setPending("quote");
		try {
			if (!/^\d{1,2}(\.\d{1,2})?$/.test(slippage)) throw Error("Enter slippage as a percentage from 0 to 10.");
			const slippageBps = Math.round(Number(slippage) * 100);
			if (slippageBps > 1000) throw Error("Slippage must be between 0 and 10 percent.");
			const payload = {
				inputMint: input.mint, outputMint: output.mint,
				atomicAmount: atomic(value, input.decimals), slippageBps,
			};
			if (mode === "live" && (!supportsSigning || !active)) throw Error("Connect a Solana wallet that can sign transactions.");
			const response = mode === "paper"
				? await api("quotes/paper", payload)
				: await api("trade/order", { ...payload, owner: active!.account.address });
			if (mode === "paper" || currentConnection.current === active) {
				setNow(Date.now());
				setQuote(response);
			}
		} catch (error) { setMessage(errorText(error, "Jupiter could not quote this pair.")); }
		finally { setPending(null); }
	}
	async function submitSwap() {
		const active = currentConnection.current;
		if (network !== "mainnet" || !quote || !("transaction" in quote) || !active || !enabled || busy) return;
		if (Date.now() >= quote.expiresAt) { setMessage("The order expired. Request a fresh quote."); return; }
		const sign = active.wallet.features["solana:signTransaction"] as Sign | undefined;
		if (!sign) return;
		setMessage("");
		setPending("sign");
		let submitted = false;
		try {
			const transaction = Uint8Array.from(atob(quote.transaction), (value) => value.charCodeAt(0));
			const [signed] = await sign.signTransaction({ account: active.account, chain: mainnet, transaction });
			if (!signed || currentConnection.current !== active) throw Error("Wallet changed or did not sign. Request a new order.");
			if (Date.now() >= quote.expiresAt) throw Error("The order expired while the wallet was open. Request a new order.");
			const signedTransaction = btoa(String.fromCharCode(...signed.signedTransaction));
			setPending("execute");
			submitted = true;
			const response: SwapResult = await api("trade/execute", { token: quote.token, signedTransaction });
			if (currentConnection.current !== active) return;
			setResult({ swap: response, received: output });
			if (response.status === "confirmed") setRefresh(version => version + 1);
		} catch {
			setMessage(submitted ? "The submission outcome could not be confirmed. Check wallet activity before preparing another swap."
				: "The wallet did not provide a usable signature before expiry. Request a new order.");
		} finally {
			setQuote(null);
			setPending(null);
		}
	}
	const swapResult = result && (
		<div className="quote" role="status">
			<strong>{result.swap.status === "confirmed" ? "Swap confirmed" : result.swap.status === "failed" ? "Swap failed" : "Swap outcome unconfirmed"}</strong>
			{result.swap.status === "confirmed" && result.swap.outputAmount && <p>Received {displayAmount(result.swap.outputAmount, result.received.decimals)} {ticker(result.received)}</p>}
			{result.swap.status === "unknown" && <p>Check wallet activity before preparing another swap.</p>}
			{result.swap.signature && <p><a href={"https://explorer.solana.com/tx/" + result.swap.signature} target="_blank" rel="noreferrer">View transaction on Solana Explorer ↗</a></p>}
		</div>
	);

	return <>
		<header className="trade-header">
			<Link className="brand" href="/"><img src="/icon.png" width="32" height="32" alt="" />UnwindVector</Link>
			<nav aria-label="Main navigation"><Link href="/coins">Coin explorer</Link><Link href="/#planner">Unwind Preview</Link>{network === "mainnet" && <a href="#liquidity">Liquidity pools</a>}</nav>
			<div className="trade-wallet">
				<label>Solana network
					<select value={network} disabled={connecting || busy} onChange={(event) => {
						currentConnection.current = null;
						setWatchOnly("");
						setConnection(null); setBalances(null); setResult(null); setMode("paper"); clearReview();
						setNetwork(event.target.value as SolanaNetwork);
					}}>
						<option value="mainnet">Mainnet</option><option value="devnet">Devnet</option>
					</select>
				</label>
				{connection
					? <button type="button" className="light" disabled={busy} onClick={disconnect}>Disconnect {shortMint(connection.account.address)}</button>
					: <button type="button" disabled={connecting || busy} aria-expanded={choosingWallet}
						onClick={() => setChoosingWallet(!choosingWallet)}>Connect wallet</button>}
			</div>
		</header>
		<main className="terminal">
			{choosingWallet && !connection && <section className="trade-section" aria-labelledby="wallet-picker-title">
				<h2 id="wallet-picker-title">Choose a {networkLabel} wallet</h2>
				<div className="liquidity-controls">{availableWallets.map((wallet, index) =>
					<button key={wallet.name + index} className="light" type="button" disabled={connecting}
						onClick={() => connect(wallet)}>{wallet.name}</button>
				)}</div>
				{availableWallets.length === 0 && <p>No compatible wallet detected for this network. Open this page in a Solana wallet browser or enable a Wallet Standard extension.</p>}
				{message && <p role="alert" className="error">{message}</p>}
			</section>}
			<div className="terminal-heading">
				{network === "devnet" ? <h1>Solana test account</h1> :
					<div><h1>Swap Solana tokens</h1><p>Choose two tokens and check the route, fees and minimum output before trading.</p></div>}
				<span className="chain">Solana {networkLabel}</span>
			</div>
			{owner && <div className="liquidity-controls">
				<button className="light" type="button" disabled={!balances && !balanceFailed}
					onClick={() => setRefresh(version => version + 1)}>Refresh balances</button>
				{balanceFailed ? <p role="status">Wallet balance unavailable. Check the account and try again.</p>
					: !balances && <p role="status">Reading {networkLabel} balances…</p>}
			</div>}
			{network === "devnet" ? <section className="trade-section" aria-label="Devnet wallet">
				<h2>Devnet wallet</h2>
				<p>Check test SOL, tokens and transaction activity here. Devnet paper trades do not move funds. Switch to Mainnet for Jupiter swaps.</p>
				{!choosingWallet && message && <p role="alert" className="error">{message}</p>}
				{!connection && !watchOnly && <form className="liquidity-controls" onSubmit={event => {
					event.preventDefault();
					setMessage("");
					setChoosingWallet(false);
					setWatchOnly(String(new FormData(event.currentTarget).get("owner")).trim());
				}}>
					<label>Or view a public Devnet account without connecting
						<input name="owner" required pattern="[1-9A-HJ-NP-Za-km-z]{32,44}" maxLength={44}
							autoComplete="off" spellCheck={false} placeholder="Public account only" title="Enter a public Solana account" />
					</label>
					<button type="submit" className="light">View account</button>
				</form>}
				{watchOnly && <div className="liquidity-controls">
					<strong>Viewing {shortMint(watchOnly)}</strong>
					<button type="button" className="light" onClick={() => { setWatchOnly(""); setBalances(null); }}>Clear account</button>
				</div>}
				{connection && !connection.account.chains.includes(devnet) && <p>Showing Devnet data for your Solana account. Your wallet network stays unchanged.</p>}
				{balances && <p>Devnet balance · {displayAmount(balances.solLamports, 9)} SOL</p>}
				{balances && (balances.tokensPartial || !balances.tokens) &&
					<p role="status">Some Devnet token balances could not be loaded. Refresh balances to try again.</p>}
				{balances?.tokens && (balances.tokens.length > 0 ? <div className="scroll">
					<table aria-label="Devnet token balances">
						<thead><tr><th scope="col">Token on Explorer</th><th scope="col">Program</th><th scope="col">Balance</th></tr></thead>
						<tbody>{balances.tokens.map(token => <tr key={token.mint}>
							<th scope="row"><a href={"https://explorer.solana.com/address/" + token.mint + "?cluster=devnet"}
								target="_blank" rel="noreferrer">{shortMint(token.mint)} ↗</a></th>
							<td>{token.program}</td><td>{displayAmount(token.amount, token.decimals)}</td>
						</tr>)}</tbody>
					</table>
				</div> : !balances.tokensPartial && <p>No positive Devnet token balances.</p>)}
				<DevnetDesk />
			</section> : <>
			<div className="trade-layout">
				<section className="market-overview" aria-labelledby="trade-pair">
					<h2 id="trade-pair">{ticker(input)} / {ticker(output)}</h2>
					<p>{input.name} → {output.name}</p>
					{balances && <p>Wallet balance · {displayAmount(balances.solLamports, 9)} SOL{balances.usdcAtomic !== undefined && " · " + displayAmount(balances.usdcAtomic, 6) + " USDC"}</p>}
					<div className="market-note">
						<Link href="/coins">Browse CoinGecko prices →</Link>
						<Link href="/#markets-heading">Explore Solana pools →</Link>
					</div>
					<p className="trade-source">Swap routes and token search by <a href="https://jup.ag/">Jupiter</a></p>
				</section>
				<section className="ticket" aria-label="Swap ticket">
					<div className="trade-tabs" role="group" aria-label="Trading mode">
						<button type="button" disabled={busy} aria-pressed={mode === "paper"} onClick={() => { setMode("paper"); clearReview(); }}>Paper trading</button>
						<button type="button" disabled={busy || !enabled} aria-pressed={mode === "live"} onClick={() => { setMode("live"); clearReview(); }}>Live swap</button>
					</div>
					{!enabled && <p className="trade-help">Live swaps are disabled on this server. Paper quotes are available.</p>}
					{mode === "live" && !supportsSigning && <p className="trade-help">Connect a wallet that can sign Solana transactions.</p>}
					<div className="pair-picker">
						<div>
							<button type="button" className="light pair-token" disabled={busy} aria-expanded={picker === "input"}
								onClick={() => setPicker(picker === "input" ? null : "input")}>Pay token <strong>{ticker(input)}</strong></button>
							{picker === "input" && <TokenPicker current={input} other={output.mint} onSelect={(token) => pick("input", token)} />}
						</div>
						<button type="button" className="light pair-flip" aria-label="Flip token pair" disabled={busy} onClick={flip}>⇅</button>
						<div>
							<button type="button" className="light pair-token" disabled={busy} aria-expanded={picker === "output"}
								onClick={() => setPicker(picker === "output" ? null : "output")}>Receive token <strong>{ticker(output)}</strong></button>
							{picker === "output" && <TokenPicker current={output} other={input.mint} onSelect={(token) => pick("output", token)} />}
						</div>
					</div>
					<form className="swap-form" onSubmit={requestQuote}>
						<label>You pay <span>{ticker(input)}</span><input required disabled={busy} inputMode="decimal" maxLength={39}
							value={value} onChange={(event) => { setValue(event.target.value); clearReview(); }} /></label>
						<label>Slippage tolerance (%)<input required disabled={busy} inputMode="decimal" maxLength={5}
							value={slippage} onChange={(event) => { setSlippage(event.target.value); clearReview(); }} /></label>
						<button disabled={busy || (mode === "live" && !supportsSigning)}>
							{pending === "quote" ? "Requesting quote…" : mode === "paper" ? "Review paper quote" : "Review live swap"}
						</button>
					</form>
					{message && <p role="alert" className="error">{message}</p>}
					{quote && <div className="quote" aria-live="polite">
						<p className="eyebrow">{expired ? "QUOTE EXPIRED" : "transaction" in quote ? "LIVE SWAP REVIEW" : "PAPER QUOTE"}</p>
						<h3>{displayAmount(quote.outAmount, output.decimals)} {ticker(output)}</h3>
						<p>Estimated output · Minimum {displayAmount(quote.minimumOutput, output.decimals)} {ticker(output)}</p>
						<p>Slippage {quote.slippageBps / 100}% · Route {quote.router ?? "Unavailable"} · Provider fee {quote.platformFeeBps == null ? "Unavailable" : quote.platformFeeBps + " bps"}</p>
						<p>Price impact {quote.priceImpact === null ? "Unavailable" : quote.priceImpact + "%"} · Signature fee {quote.networkFeeLamports ?? "Unavailable"} lamports · Priority fee {quote.priorityFeeLamports ?? "Unavailable"} lamports · Rent {quote.rentFeeLamports ?? "Unavailable"} lamports</p>
						{"transaction" in quote && <button type="button" disabled={busy || expired} onClick={submitSwap}>
							{pending === "sign" ? "Waiting for wallet…" : pending === "execute" ? "Submitting swap…" : "Sign and submit swap"}
						</button>}
					</div>}
					{swapResult}
				</section>
			</div>
			<LiquidityDesk input={input} output={output} owner={connection?.account.address} />
			<section id="opportunities">
				<h2>Explore staking</h2>
				<div className="opportunity"><h3>Native SOL staking</h3><p>Delegate SOL to a validator through a compatible wallet. Rewards vary, and unstaking takes time.</p>
					<a href="https://solana.com/staking" target="_blank" rel="noreferrer">Visit Solana staking guide ↗</a></div>
			</section>
			</>}
			<WalletWatcher key={network + owner} network={network} owner={owner} swapSignature={result?.swap.signature} />
		</main>
		<footer>UnwindVector</footer>
	</>;
}
