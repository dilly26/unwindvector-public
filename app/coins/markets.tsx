"use client";

import { useState } from "react";
import { type CoinMarket, type CoinResult, type Currency, maxPage, pageSize, watchlistLimit } from "../../lib/coin-data";
import { Change, CoinLink, CurrencySelect, FeedStatus, WatchButton, money, useCoinFeed, useWatchlist } from "./components";

export function CoinMarkets({ initialCurrency }: { initialCurrency: Currency }) {
	const [currency, setCurrency] = useState(initialCurrency);
	const [input, setInput] = useState("");
	const [query, setQuery] = useState("");
	const [watching, setWatching] = useState(false);
	const [page, setPage] = useState(1);
	const watchlist = useWatchlist();
	const mode = watching ? "watch" : query ? "search" : "markets";
	const path = mode === "search" ? "search?" + new URLSearchParams({ q: query })
		: mode === "watch" && !watchlist.ids.length ? null
		: "markets?" + new URLSearchParams({
			currency, page: String(watching ? 1 : page),
			...(watching ? { ids: [...watchlist.ids].sort().join(",") } : {}),
		});
	const feed = useCoinFeed<(CoinMarket | CoinResult)[]>(path, mode === "search" ? undefined : 60_000);
	const rows = feed.feed?.data ?? [];
	const title = mode === "watch" ? "Watchlist" : mode === "search" ? "Search results" : "Top coins by market cap";

	return <>
		<div className="coin-hero">
			<h1>Coin explorer</h1>
			<p>Find a cryptocurrency, check its market data and explore how its price has moved.</p>
			<form className="coin-search" onSubmit={(event) => {
				event.preventDefault();
				const term = input.trim();
				if (term.length < 2) return;
				if (mode === "search" && term === query) feed.refresh();
				setQuery(term);
				setWatching(false);
			}}>
				<label htmlFor="coin-search">Search by name or ticker</label>
				<div>
					<input id="coin-search" type="search" required minLength={2} maxLength={80} value={input}
						onChange={(event) => setInput(event.target.value)} placeholder="Bitcoin, ETH, Solana" />
					<button>Search</button>
				</div>
			</form>
		</div>
		<section className="coin-panel" aria-labelledby="coin-table-title">
			<div className="coin-toolbar">
				<div className="coin-tabs" role="group" aria-label="Market views">
					<button type="button" className={mode === "markets" ? "" : "light"} aria-pressed={mode === "markets"}
						onClick={() => { setQuery(""); setInput(""); setWatching(false); }}>Markets</button>
					<button type="button" className={watching ? "" : "light"} aria-pressed={watching}
						onClick={() => setWatching(true)}>Watchlist{watchlist.ids.length > 0 && ` (${watchlist.ids.length})`}</button>
				</div>
				<div className="coin-controls">
					{path && <button type="button" className="light" onClick={feed.refresh} disabled={feed.busy}>Refresh</button>}
					<CurrencySelect currency={currency} onChange={setCurrency} />
				</div>
			</div>
			<h2 id="coin-table-title">{title}</h2>
			<FeedStatus {...feed} onRetry={feed.refresh} />
			{mode === "search" && <p className="coin-muted">Matches for “{query}”</p>}
			{mode === "watch" && !watchlist.ids.length && <p>Use the star next to any coin to follow it in this browser.</p>}
			{mode === "watch" && watchlist.ids.length >= watchlistLimit && <p>Your watchlist holds up to {watchlistLimit} coins.</p>}
			{feed.feed && !rows.length && <p>{mode === "search" ? "No coins matched this search." : "CoinGecko returned no price data for this view."}</p>}
			{rows.length > 0 && <div className="coin-table-scroll">
				<table aria-labelledby="coin-table-title">
					<thead><tr><th scope="col">Rank</th><th scope="col">Coin</th>
						{mode !== "search" && <><th scope="col">Price</th><th scope="col">24h</th><th scope="col">Market cap</th><th scope="col">24h volume</th></>}
						<th scope="col" className="coin-table-watch">Watch</th>
					</tr></thead>
					<tbody>{rows.map((coin) => <tr key={coin.id}>
						<td>{coin.rank ?? "—"}</td><th scope="row"><CoinLink coin={coin} currency={currency} /></th>
						{"price" in coin && <>
							<td>{money(coin.price, currency)}</td><td><Change value={coin.change} /></td>
							<td>{money(coin.cap, currency, true)}</td><td>{money(coin.volume, currency, true)}</td>
						</>}
						<td><WatchButton coin={coin} watchlist={watchlist} /></td>
					</tr>)}</tbody>
				</table>
			</div>}
			{mode === "markets" && (feed.feed || page > 1) && <div className="coin-pagination">
				<button type="button" className="light" disabled={page === 1 || feed.busy} onClick={() => setPage(page - 1)}>Previous</button>
				<span>Page {page}</span>
				<button type="button" className="light" disabled={feed.busy || rows.length < pageSize || page >= maxPage}
					onClick={() => setPage(page + 1)}>Next</button>
			</div>}
		</section>
	</>;
}
