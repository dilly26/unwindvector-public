import "./coins.css";
import Link from "next/link";

export default function CoinLayout({ children }: { children: React.ReactNode }) {
	return <>
		<header className="coin-header">
			<Link className="brand" href="/"><img src="/icon.png" width="32" height="32" alt="" />UnwindVector</Link>
			<nav aria-label="Main navigation">
				<Link href="/coins">Coin explorer</Link>
				<Link href="/#planner">Unwind Preview</Link>
				<Link href="/trade">Trading terminal</Link>
			</nav>
		</header>
		<main className="coin-explorer">
			<p className="coin-attribution">Powered by <a href="https://www.coingecko.com/en/api">CoinGecko</a></p>
			{children}
		</main>
		<footer className="coin-footer">
			<Link href="/#markets-heading">Solana pool discovery</Link>
		</footer>
	</>;
}
