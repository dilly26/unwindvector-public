import assert from "node:assert/strict";
import test from "node:test";
import bs58 from "bs58";
import { devnetBalance, devnetRpc, walletActivity } from "../lib/solana-markets.ts";
import { solMint, usdcMint } from "../lib/trade-data.ts";

const spl = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const extensions = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
function row(index: number, amount: string, program = spl, owner = solMint) {
	return {
		pubkey: bs58.encode(new Uint8Array(32).fill(index)),
		account: { owner: program, data: { parsed: { type: "account", info: {
			owner, mint: program === spl ? usdcMint : solMint, state: "initialized",
			tokenAmount: { decimals: 6, amount },
		} } } },
	};
}

test("Devnet aggregates exact token units per mint and excludes zero holdings", async () => {
	const result = await devnetBalance(solMint, async (method, params) => {
		assert.equal(params[0], solMint);
		if (method === "getBalance") return { value: 1234 };
		assert.equal(method, "getTokenAccountsByOwner");
		assert.deepEqual(params[2], { encoding: "jsonParsed", commitment: "confirmed" });
		if ((params[1] as { programId: string }).programId === spl)
			return { value: [row(1, "9007199254740993"), row(2, "4")] };
		assert.deepEqual(params[1], { programId: extensions });
		return { value: [row(3, "5", extensions)] };
	});
	assert.deepEqual(result, {
		solLamports: "1234", tokensPartial: false,
		tokens: [
			{ mint: usdcMint, amount: "9007199254740997", decimals: 6, program: "SPL" },
			{ mint: solMint, amount: "5", decimals: 6, program: "Token-2022" },
		],
	});
});

test("Devnet preserves SOL on outages and rejects incomplete or duplicated program totals", async () => {
	for (const rows of [null, [row(1, "1"), row(1, "1")], [row(2, "1", spl, usdcMint)], [row(3, "-1")]]) {
		const result = await devnetBalance(solMint, async (method, params) => {
			if (method === "getBalance") return { value: 0 };
			if ((params[1] as { programId: string }).programId === extensions)
				return { value: [row(4, "0", extensions)] };
			if (!rows) throw Error("RPC unavailable");
			return { value: rows };
		});
		assert.deepEqual(result, { solLamports: "0", tokens: [], tokensPartial: true });
	}
	await assert.rejects(devnetBalance(solMint, async () => ({ value: -1 })), /invalid Devnet balance/);
	await assert.rejects(walletActivity(solMint, async () => [{}]), /invalid activity/);
});

test("A custom RPC must report the Devnet genesis hash before receiving an account", async (t) => {
	const previous = process.env.SOLANA_DEVNET_RPC_URL;
	const db = process.env.DATABASE_URL;
	t.after(() => {
		if (previous === undefined) delete process.env.SOLANA_DEVNET_RPC_URL;
		else process.env.SOLANA_DEVNET_RPC_URL = previous;
		if (db !== undefined) process.env.DATABASE_URL = db;
	});
	process.env.SOLANA_DEVNET_RPC_URL = "https://devnet.invalid";
	delete process.env.DATABASE_URL;
	const rpc = t.mock.method(globalThis, "fetch", async (_input: unknown, options: RequestInit) => {
		const request = JSON.parse(String(options.body));
		assert.equal(request.method, "getGenesisHash");
		assert.deepEqual(request.params, []);
		return Response.json({ jsonrpc: "2.0", id: 1, result: "another-cluster" });
	});
	await assert.rejects(walletActivity(solMint, devnetRpc), /not connected to Devnet/);
	assert.equal(rpc.mock.callCount(), 1);
});
