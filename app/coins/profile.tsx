"use client";

import Link from "next/link";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { type CoinDetails, type Currency, type PricePoint, chartRanges } from "../../lib/coin-data";
import { Change, CoinIdentity, CurrencySelect, FeedStatus, WatchButton, money, quantity, useCoinFeed, useWatchlist } from "./components";

function PriceChart({ points, currency, days }: { points: PricePoint[]; currency: Currency; days: number }) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const plot = useRef<HTMLDivElement>(null);
	const [selected, setSelected] = useState<number | null>(null);
	const index = selected ?? points.length - 1;
	const highlighted = points[index];
	const first = points[0][0];
	const last = points[points.length - 1][0];
	const prices = points.map((point) => point[1]);
	const minimum = Math.min(...prices);
	const maximum = Math.max(...prices);
	const padding = (maximum - minimum || maximum || 1) * 0.06;
	const lower = Math.max(0, minimum - padding);
	const upper = maximum + padding;
	const horizontal = (highlighted[0] - first) / (last - first || 1);
	const vertical = 1 - (highlighted[1] - lower) / (upper - lower);
	const shortDate = new Intl.DateTimeFormat(undefined, days === 1
		? { hour: "numeric", minute: "numeric" } : { month: "short", day: "numeric" });

	function seek(event: PointerEvent<HTMLDivElement>) {
		const rect = event.currentTarget.getBoundingClientRect();
		const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left - 4) / Math.max(1, rect.width - 8)));
		const target = first + ratio * (last - first);
		let low = 0;
		let high = points.length - 1;
		while (low < high) {
			const middle = Math.floor((low + high) / 2);
			if (points[middle][0] < target) low = middle + 1;
			else high = middle;
		}
		const previous = low - 1;
		setSelected(previous >= 0 && target - points[previous][0] < points[low][0] - target ? previous : low);
	}

	useEffect(() => {
		const element = plot.current;
		if (!element) return;
		const scroll = (event: WheelEvent) => {
			const horizontal = event.shiftKey ? event.deltaX || event.deltaY : event.deltaX;
			if (event.ctrlKey || !horizontal || (!event.shiftKey && Math.abs(horizontal) < Math.abs(event.deltaY))) return;
			event.preventDefault();
			const steps = Math.sign(horizontal) * Math.max(1, Math.round(Math.abs(horizontal) / 32));
			setSelected((value) => Math.max(0, Math.min(points.length - 1, (value ?? points.length - 1) + steps)));
		};
		element.addEventListener("wheel", scroll, { passive: false });
		return () => element.removeEventListener("wheel", scroll);
	}, [points.length]);

	useEffect(() => {
		const element = canvas.current;
		const context = element?.getContext("2d");
		if (!element || !context) return;
		function draw() {
			if (!element || !context) return;
			const { width, height } = element.getBoundingClientRect();
			const pixelRatio = window.devicePixelRatio || 1;
			element.width = Math.round(width * pixelRatio);
			element.height = Math.round(height * pixelRatio);
			context.scale(pixelRatio, pixelRatio);
			const x = (time: number) => 4 + ((time - first) / (last - first || 1)) * (width - 8);
			const y = (price: number) => 2 + (1 - (price - lower) / (upper - lower)) * (height - 4);
			context.strokeStyle = "#d9e2d9";
			context.lineWidth = 1;
			for (const level of [lower, (lower + upper) / 2, upper]) {
				context.beginPath();
				context.moveTo(0, y(level));
				context.lineTo(width, y(level));
				context.stroke();
			}
			context.beginPath();
			context.moveTo(x(points[0][0]), y(points[0][1]));
			for (const [time, price] of points) context.lineTo(x(time), y(price));
			context.strokeStyle = "#2d674c";
			context.lineWidth = 2;
			context.stroke();
			context.lineTo(x(last), height);
			context.lineTo(x(first), height);
			context.closePath();
			const area = context.createLinearGradient(0, 0, 0, height);
			area.addColorStop(0, "#87bc9870");
			area.addColorStop(1, "#87bc9805");
			context.fillStyle = area;
			context.fill();
		}
		draw();
		const resize = new ResizeObserver(draw);
		resize.observe(element);
		return () => resize.disconnect();
	}, [points, first, last, lower, upper]);

	return <div className="coin-chart">
		<div className="coin-chart-selected">
			<strong>{money(highlighted[1], currency)}</strong>
			<time dateTime={new Date(highlighted[0]).toISOString()}>{new Date(highlighted[0]).toLocaleString()}</time>
		</div>
		<div className="coin-plot">
			<div className="coin-chart-surface" ref={plot} tabIndex={0} role="slider" aria-label="Explore price points"
				aria-valuemin={0} aria-valuemax={points.length - 1} aria-valuenow={index}
				aria-valuetext={new Date(highlighted[0]).toLocaleString() + " · " + money(highlighted[1], currency)}
				onPointerDown={(event) => {
					event.currentTarget.setPointerCapture(event.pointerId);
					seek(event);
				}}
				onPointerMove={(event) => { if (event.pointerType === "mouse" || event.currentTarget.hasPointerCapture(event.pointerId)) seek(event); }}
				onKeyDown={(event) => {
					const offset = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[event.key];
					if (event.key === "Home") setSelected(0);
					else if (event.key === "End") setSelected(points.length - 1);
					else if (offset) setSelected(Math.max(0, Math.min(points.length - 1, index + offset)));
					else return;
					event.preventDefault();
				}}>
				<canvas ref={canvas} aria-hidden="true" />
				<span aria-hidden="true" className="coin-chart-cursor" style={{ left: `calc(${horizontal * 100}% + ${4 - horizontal * 8}px)` }}>
					<i style={{ top: `calc(${vertical * 100}% + ${2 - vertical * 4}px)` }} />
				</span>
			</div>
			<div aria-hidden="true" className="coin-chart-axis">
				<span>{money(upper, currency, upper >= 1000)}</span>
				<span>{money((lower + upper) / 2, currency, upper >= 1000)}</span>
				<span>{money(lower, currency, upper >= 1000)}</span>
			</div>
		</div>
		<div className="coin-chart-dates"><span>{shortDate.format(first)}</span><span>{shortDate.format(last)}</span></div>
	</div>;
}

export function CoinProfile({ id, initialCurrency }: { id: string; initialCurrency: Currency }) {
	const [currency, setCurrency] = useState(initialCurrency);
	const [days, setDays] = useState<number>(1);
	const watchlist = useWatchlist();
	const path = "coins/" + id;
	const detail = useCoinFeed<CoinDetails>(path + "?currency=" + currency, 60_000);
	const coin = detail.feed?.data;
	const prices = useCoinFeed<PricePoint[]>(coin ? path + "/chart?currency=" + currency + "&days=" + days : null, 300_000);
	const values = coin ? [
		["Market cap", money(coin.cap, currency, true)],
		["24h volume", money(coin.volume, currency, true)],
		["Fully diluted valuation", money(coin.fullyDiluted, currency, true)],
		["24h low / high", money(coin.low, currency) + " / " + money(coin.high, currency)],
		["All-time high", money(coin.ath, currency)],
		["Circulating supply", quantity(coin.circulating)],
		["Total supply", quantity(coin.total)],
		["Max supply", quantity(coin.maximum)],
	] : [];

	return <>
		<div className="coin-profile-nav"><Link href={"/coins" + (currency === "usd" ? "" : "?currency=" + currency)}>← Coin explorer</Link>
			<CurrencySelect currency={currency} onChange={setCurrency} /></div>
		<div className="coin-profile-hero">
			<div className="coin-profile-title">
				<h1>{coin ? <CoinIdentity coin={coin} iconSize={48} /> : id}</h1>
				{coin && <WatchButton coin={coin} watchlist={watchlist} />}
			</div>
			{coin && <>
				<div className="coin-spot"><strong>{money(coin.price, currency)}</strong><span><Change value={coin.change} /> <span className="coin-muted">24h</span></span></div>
				{coin.rank !== null && <p className="coin-muted">Market cap rank #{coin.rank}</p>}
			</>}
			<FeedStatus {...detail} onRetry={detail.refresh} />
		</div>
		{coin && <>
			<div className="coin-profile-grid">
				<section className="coin-panel" aria-labelledby="coin-chart-title">
					<h2 id="coin-chart-title">Price history</h2>
					<div className="coin-tabs" role="group" aria-label="Price history period">
						{chartRanges.map((period) => <button type="button" key={period} aria-pressed={days === period}
							className={days === period ? "" : "light"} onClick={() => setDays(period)}>
							{period === 365 ? "1Y" : period + "D"}
						</button>)}
					</div>
					<FeedStatus {...prices} onRetry={prices.refresh} />
					{prices.feed && (prices.feed.data.length > 1
						? <PriceChart key={currency + days + prices.feed.fetchedAt} points={prices.feed.data} currency={currency} days={days} />
						: <p>CoinGecko returned too few price points for this period.</p>)}
				</section>
				<section className="coin-panel" aria-labelledby="coin-stats-title">
					<h2 id="coin-stats-title">Market statistics</h2>
					<dl className="coin-stats">{values.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
				</section>
			</div>
			<section className="coin-panel coin-about">
				<h2>About {coin.name}</h2>
				{coin.description ? <p>{coin.description}</p> : <p>CoinGecko has no project description for this coin.</p>}
				{coin.categories.length > 0 && <p className="coin-muted">{coin.categories.join(" · ")}</p>}
				<div className="actions">
					{coin.solanaMint && <Link href={"/trade?token=" + coin.solanaMint}>Trade on Solana →</Link>}
					{coin.website && <a href={coin.website} target="_blank" rel="noreferrer">Project website ↗</a>}
					<a href={"https://www.coingecko.com/en/coins/" + id} target="_blank" rel="noreferrer">View on CoinGecko ↗</a>
				</div>
			</section>
		</>}
	</>;
}
