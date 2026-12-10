import { pathToFileURL } from "node:url";

const base = "https://pro-api.coingecko.com/api/v3";
const mint = "So11111111111111111111111111111111111111112";

export async function verifyCoinGecko(key, request = fetch) {
	if (!key?.trim()) throw Error("Set COINGECKO_API_KEY in .env.local or the server environment.");
	async function read(path) {
		const response = await request(base + path, {
			headers: { "x-cg-pro-api-key": key },
			redirect: "error",
			signal: AbortSignal.timeout(10000),
		});
		if (!response.ok) throw Error("CoinGecko " + path.split("?")[0] + " returned HTTP " + response.status);
		return response.json();
	}
	const ping = await read("/ping");
	if (typeof ping.gecko_says !== "string") throw Error("Unexpected CoinGecko ping response");
	const quote = await read("/onchain/simple/networks/solana/token_price/" + mint + "?include_24hr_price_change=true");
	const attributes = quote?.data?.attributes;
	const price = Number(attributes?.token_prices?.[mint]);
	if (!(price > 0 && Number.isFinite(price))) throw Error("Missing wrapped SOL price");
	const change = attributes?.h24_price_change_percentage?.[mint];
	return {provider:"CoinGecko Pro",network:"solana",mint,priceUsd:price,change24hPct:change == null ? null : Number(change),fetchedAt:new Date().toISOString()};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	try { console.log(JSON.stringify(await verifyCoinGecko(process.env.COINGECKO_API_KEY))); }
	catch (error) { console.error(error.message); process.exitCode = 1; }
}
