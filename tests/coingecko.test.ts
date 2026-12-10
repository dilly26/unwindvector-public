import test from "node:test";
import assert from "node:assert/strict";
import { verifyCoinGecko } from "../scripts/coingecko.mjs";

test("first-call check authenticates both requests and accepts zero change", async () => {
	const mint = "So11111111111111111111111111111111111111112";
	const paths: string[] = [];
	const request: typeof fetch = async (url, options) => {
		const u = new URL(String(url));
		assert.equal(u.origin,"https://pro-api.coingecko.com");
		assert.equal(new Headers(options?.headers).get("x-cg-pro-api-key"),"fixture");
		assert.equal(options?.redirect,"error");
		paths.push(u.pathname + u.search);
		return Response.json(paths.length===1?{gecko_says:"ok"}:{data:{attributes:{token_prices:{[mint]:"42.25"},h24_price_change_percentage:{[mint]:"0"}}}});
	};
	const result = await verifyCoinGecko("fixture", request);
	assert.deepEqual(paths,["/api/v3/ping","/api/v3/onchain/simple/networks/solana/token_price/"+mint+"?include_24hr_price_change=true"]);
	assert.equal(result.priceUsd,42.25);
	assert.equal(result.change24hPct,0);
});

test("first-call failures expose only the endpoint and status", async()=>{
	await assert.rejects(()=>verifyCoinGecko("fixture",async()=>new Response("private upstream diagnostic",{status:401})),{message:"CoinGecko /ping returned HTTP 401"});
	await assert.rejects(()=>verifyCoinGecko(""),/Set COINGECKO_API_KEY/);
});
