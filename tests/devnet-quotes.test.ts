import test from "node:test";
import assert from "node:assert/strict";
import { testQuote } from "../lib/devnet-quotes.ts";
import { solMint, usdcMint } from "../lib/trade-data.ts";

test("Devnet quotes bind the direction, exact size and slippage and omit transaction data", async () => {
	const input = {inputMint:solMint,outputMint:usdcMint,atomicAmount:"100"};
	const fixture = (changes: object) => async (url: URL | RequestInfo) => {
		assert.equal(new URL(String(url)).hostname, "transaction-v1-devnet.raydium.io");
		return Response.json({success:true,data:{...input, inputAmount:"100", outputAmount:"2000",
			otherAmountThreshold:"1990",slippageBps:50,swapType:"BaseIn",routePlan:[{}],transaction:"unused",...changes}});
	};
	assert.deepEqual(await testQuote(input,fixture({})),{output:"2000",minimum:"1990"});
	for (const changes of [{inputMint:usdcMint},{inputAmount:"90"},{otherAmountThreshold:"1989"},{routePlan:[]}])
		await assert.rejects(testQuote(input,fixture(changes)),/could not be verified/);
});
