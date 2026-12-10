import assert from "node:assert/strict";
import test from "node:test";
import { ed25519 } from "@noble/curves/ed25519.js";
import bs58 from "bs58";
import { executeSwap, prepareSwap } from "../lib/swap.ts";
import { solMint, usdcMint } from "../lib/trade-data.ts";

test("only the unchanged order signed by its mainnet wallet reaches Jupiter execute", async (t) => {
	t.mock.method(Date, "now", () => now);
	const before = { live: process.env.ENABLE_LIVE_SWAPS, key: process.env.SWAP_SIGNING_KEY };
	t.after(() => {
		if (before.live === undefined) delete process.env.ENABLE_LIVE_SWAPS;
		else process.env.ENABLE_LIVE_SWAPS = before.live;
		if (before.key === undefined) delete process.env.SWAP_SIGNING_KEY;
		else process.env.SWAP_SIGNING_KEY = before.key;
	});
	process.env.ENABLE_LIVE_SWAPS = "true";
	process.env.SWAP_SIGNING_KEY = "f1".repeat(32);
	const secret = new Uint8Array(32).fill(9);
	const publicKey = ed25519.getPublicKey(secret);
	const owner = bs58.encode(publicKey);
	const message = Buffer.concat([Buffer.from([128, 1, 0, 0, 1]), publicKey, Buffer.alloc(34)]);
	const unsigned = Buffer.concat([Buffer.from([1]), Buffer.alloc(64), message]);
	const signature = ed25519.sign(message, secret);
	const signed = Buffer.concat([Buffer.from([1]), signature, message]);
	let now = Date.UTC(2026, 11, 10);
	let executed = 0;
	const request: typeof fetch = async (url, init) => {
		const u = new URL(String(url));
		assert.equal(u.origin, "https://api.jup.ag");
		if (u.pathname.endsWith("order")) {
			assert.equal(u.searchParams.get("taker"), owner);
			return Response.json({ inputMint: usdcMint, outputMint: solMint, inAmount: "5000", outAmount: "32000",
				otherAmountThreshold: "31840", swapMode: "ExactIn", slippageBps: 50, requestId: "order-fixture",
				taker: owner, transaction: unsigned.toString("base64") });
		}
		executed++;
		assert.deepEqual(JSON.parse(String(init?.body)), { requestId: "order-fixture", signedTransaction: signed.toString("base64") });
		return Response.json({ status: "Success", code: 0, signature: bs58.encode(signature), outputAmountResult: "31900" });
	};
	const order = await prepareSwap({ inputMint: usdcMint, outputMint: solMint, atomicAmount: "5000", slippageBps: 50, owner }, request);
	const base = { token: order.token, signedTransaction: signed.toString("base64") };
	await assert.rejects(executeSwap({ ...base, token: order.token + "0" }, request), /could not be verified/);
	await assert.rejects(executeSwap({ ...base, signedTransaction: unsigned.toString("base64") }, request), /could not be verified/);
	const mutated = Buffer.from(signed);
	mutated[mutated.length - 3] ^= 1;
	await assert.rejects(executeSwap({ ...base, signedTransaction: mutated.toString("base64") }, request), /could not be verified/);
	assert.equal(executed, 0);
	assert.deepEqual(await executeSwap(base, request), { status: "confirmed", signature: bs58.encode(signature), outputAmount: "31900" });
	assert.equal(executed, 1);
	now += 46_000;
	await assert.rejects(executeSwap(base, request), /expired/);
	assert.equal(executed, 1);
});
