import test from "node:test";
import assert from "node:assert/strict";
import {paperQuote} from "../lib/quote.ts";
const SOL="So11111111111111111111111111111111111111112";
const USDC="EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
test("paper quote checks route and never returns transaction data", async()=>{
	process.env.JUPITER_API_KEY="fixture";
	const request: typeof fetch = async (url, options) => {
		assert.equal(new URL(String(url)).origin,"https://api.jup.ag");
		assert.equal(new Headers(options?.headers).get("x-api-key"),"fixture");
		assert.equal(new URL(String(url)).searchParams.has("taker"),false);
		return Response.json({inputMint:USDC,outputMint:SOL,inAmount:"10000000",outAmount:"200000000",otherAmountThreshold:"199000000",slippageBps:50,transaction:"sensitive"});
	};
	const result=await paperQuote({direction:"buy",atomicAmount:"10000000",slippageBps:50},request);
	assert.equal(result.minimumOutput,"199000000");
	assert.equal("transaction" in result,false);
});
test("rejects altered routes and invalid input",async()=>{
	process.env.JUPITER_API_KEY="fixture";
	await assert.rejects(()=>paperQuote({direction:"sell",atomicAmount:"0",slippageBps:50}),/greater than zero/);
	await assert.rejects(()=>paperQuote({direction:"sell",atomicAmount:"1",slippageBps:1001}),/Slippage/);
	await assert.rejects(()=>paperQuote({direction:"buy",atomicAmount:"1",slippageBps:50},async()=>Response.json({inputMint:SOL,outputMint:USDC,inAmount:"1",outAmount:"10",otherAmountThreshold:"9"})),/verified/);
});
test("rejects oversized provider responses before reading quote fields", async () => {
	process.env.JUPITER_API_KEY = "fixture";
	await assert.rejects(
		() => paperQuote({ direction: "buy", atomicAmount: "1", slippageBps: 50 },
			async () => new Response(" ".repeat(512 * 1024 + 1))),
		/invalid quote response/,
	);
});
test("accepts a guaranteed quote with tighter slippage and rejects a weakened minimum", async () => {
	const request = (slippageBps: number, otherAmountThreshold: string): typeof fetch => async () =>
		Response.json({ inputMint: USDC, outputMint: SOL, inAmount: "10000000", outAmount: "200000000",
			otherAmountThreshold, slippageBps, swapMode: "ExactIn" });
	const input = { inputMint: USDC, outputMint: SOL, atomicAmount: "10000000", slippageBps: 50 };
	assert.equal((await paperQuote(input, request(0, "200000000"))).slippageBps, 0);
	await assert.rejects(paperQuote(input, request(51, "198980000")), /verified/);
	await assert.rejects(paperQuote(input, request(50, "198999999")), /verified/);
});
