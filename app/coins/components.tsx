"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { type CoinFeed, type CoinResult, type Currency, coinId, currencies, watchlistLimit } from "../../lib/coin-data";

type FeedState<T> = { path?: string; feed?: CoinFeed<T>; error?: string; busy: boolean };

export function useCoinFeed<T>(path: string | null, refreshEvery?: number) {
	const [state, setState] = useState<FeedState<T>>({ busy: false });
	const [revision, setRevision] = useState(0);
	useEffect(() => {
		if (!path) return;
		const controller = new AbortController();
		let busy = false;
		async function load() {
			if (busy || controller.signal.aborted) return;
			busy = true;
			setState((previous) => ({ path: path!, feed: previous.path === path ? previous.feed : undefined, busy: true }));
			try {
				const response = await fetch("/api/coin-explorer/" + path, {
					signal: controller.signal, cache: "no-store",
				});
				const value = await response.json();
				if (!response.ok) throw Error(value.error || "Coin data is temporarily unavailable.");
				if (!controller.signal.aborted) setState({ path: path!, feed: value, busy: false });
			} catch (error) {
				if (!controller.signal.aborted) setState((previous) => ({
					path: path!, feed: previous.feed, busy: false,
					error: error instanceof Error ? error.message : "Coin data is temporarily unavailable.",
				}));
			} finally {
				busy = false;
			}
		}
		void load();
		const refresh = () => {
			if (document.visibilityState === "visible") void load();
		};
		const interval = refreshEvery ? window.setInterval(refresh, refreshEvery) : undefined;
		if (refreshEvery) document.addEventListener("visibilitychange", refresh);
		return () => {
			controller.abort();
			window.clearInterval(interval);
			document.removeEventListener("visibilitychange", refresh);
		};
	}, [path, revision, refreshEvery]);
	return {
		...(state.path === path ? state : { busy: Boolean(path) }),
		refresh: () => setRevision((value) => value + 1),
	};
}

const watchlistKey = "unwindvector-coins";
function readWatchlist() {
	try {
		const values: unknown = JSON.parse(localStorage.getItem(watchlistKey) ?? "[]");
		if (Array.isArray(values))
			return [...new Set(values.filter((value): value is string => typeof value === "string" && coinId.test(value)))].slice(0, watchlistLimit);
	} catch {}
	return [];
}
export function useWatchlist() {
	const [ids, setIds] = useState<string[]>([]);
	useEffect(() => {
		const read = () => setIds(readWatchlist());
		read();
		window.addEventListener("storage", read);
		return () => window.removeEventListener("storage", read);
	}, []);
	const toggle = (id: string) => {
		const next = ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id].slice(0, watchlistLimit);
		setIds(next);
		try { localStorage.setItem(watchlistKey, JSON.stringify(next)); } catch {}
	};
	return { ids, toggle };
}

export function WatchButton({ coin, watchlist }: { coin: CoinResult; watchlist: ReturnType<typeof useWatchlist> }) {
	const active = watchlist.ids.includes(coin.id);
	return <button type="button" className="coin-watch" aria-label={(active ? "Remove " : "Watch ") + coin.name}
		aria-pressed={active} disabled={!active && watchlist.ids.length >= watchlistLimit}
		onClick={() => watchlist.toggle(coin.id)}><span aria-hidden="true">{active ? "★" : "☆"}</span></button>;
}

export function CurrencySelect({ currency, onChange }: { currency: Currency; onChange: (value: Currency) => void }) {
	return <label className="coin-currency">Currency
		<select value={currency} onChange={(event) => onChange(event.target.value as Currency)}>
			{currencies.map((value) => <option key={value} value={value}>{value.toUpperCase()}</option>)}
		</select>
	</label>;
}

export function CoinIdentity({ coin, iconSize = 32 }: { coin: CoinResult; iconSize?: number }) {
	return <span className="coin-identity">
		{coin.image
			? <img alt="" width={iconSize} height={iconSize} src={coin.image} loading="lazy" referrerPolicy="no-referrer" />
			: <span aria-hidden="true" className="coin-placeholder" style={{ width: iconSize, height: iconSize }}>{coin.symbol.slice(0, 1).toUpperCase()}</span>}
		<span>{coin.name} <small>{coin.symbol.toUpperCase()}</small></span>
	</span>;
}

export function CoinLink({ coin, currency }: { coin: CoinResult; currency: Currency }) {
	return <Link className="coin-link" href={"/coins/" + coin.id + (currency === "usd" ? "" : "?currency=" + currency)}>
		<CoinIdentity coin={coin} />
	</Link>;
}

export function FeedStatus({ feed, error, busy, onRetry }: {
	feed?: CoinFeed<unknown>; error?: string; busy: boolean; onRetry: () => void;
}) {
	return <div className="coin-feed-status" aria-live="polite">
		{error && <p className="coin-error">{error} {feed && "Showing the last available data."} <button type="button" className="light" onClick={onRetry}>Retry</button></p>}
		{busy && <p>{feed ? "Checking for updates…" : "Loading from CoinGecko…"}</p>}
		{feed?.stale && !error && <p>CoinGecko is delayed. Showing the last available data.</p>}
	</div>;
}

const moneyFormats = Object.fromEntries(currencies.map((currency) => [currency, {
	price: new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }),
	small: new Intl.NumberFormat("en", { style: "currency", currency, maximumSignificantDigits: 4 }),
	compact: new Intl.NumberFormat("en", { style: "currency", currency, notation: "compact", maximumFractionDigits: 2 }),
}]));
const units = new Intl.NumberFormat("en", { maximumFractionDigits: 4 });

export function money(value: number | null, currency: Currency, compact = false) {
	if (value === null) return "—";
	const formats = moneyFormats[currency];
	if (compact) return formats.compact.format(value);
	return (value !== 0 && Math.abs(value) < 1 ? formats.small : formats.price).format(value);
}

export function quantity(value: number | null) {
	return value === null ? "—" : units.format(value);
}

export function Change({ value }: { value: number | null }) {
	if (value === null) return <>—</>;
	return <span className={value < 0 ? "coin-negative" : value > 0 ? "coin-positive" : undefined}>
		{(value > 0 ? "+" : "") + value.toFixed(2)}%
	</span>;
}
