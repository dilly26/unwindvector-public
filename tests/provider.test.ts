import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import bs58 from "bs58";
import { readJson, reconcileRecentTrades, snapshot, USDC, walletSummary } from "../lib/providers.ts";
const cp = "CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C",
	spl = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
	authority = bs58.decode("GpMZbSM2GgvTKHJirzeGfMFoaZ8UR2X7F4v8vHTvxFbL");
function encoded(owner: string, b: Buffer) {
	return { owner, data: [b.toString("base64"), "base64"] };
}
function sample(reverse: boolean, age = 0, lag = 0) {
	const id = bs58.encode(Buffer.alloc(32, 9)),
		token = bs58.encode(Buffer.alloc(32, 7)),
		m = reverse ? [USDC, token] : [token, USDC];
	const tagged = (size: number, name: string) => {
		const b = Buffer.alloc(size);
		createHash("sha256")
			.update("account:" + name)
			.digest()
			.copy(b, 0, 0, 8);
		return b;
	};
	const pool = tagged(637, "PoolState"),
		config = tagged(236, "AmmConfig");
	const keys = [1, 2, 3, 4]
		.map((n) => bs58.encode(Buffer.alloc(32, n)))
		.concat(m, [spl, spl]);
	keys.forEach((v, i) =>
		pool.set(bs58.decode(v), [8, 72, 104, 136, 168, 200, 232, 264][i]),
	);
	pool.set([0, 0, 9, 6, 6], 328);
	pool.writeBigUInt64LE(1000000n, 333);
	for (const start of [341, 357, 397]) {
		pool.writeBigUInt64LE(11n, start);
		pool.writeBigUInt64LE(17n, start + 8);
	}
	config.writeBigUInt64LE(3000n, 12);
	const vaults = m.map((v, i) => {
		const b = Buffer.alloc(165);
		b.set(bs58.decode(v));
		b.set(authority, 32);
		b[108] = 1;
		b.writeBigUInt64LE(i ? 20000n : 10000n, 64);
		return encoded(spl, b);
	});
	const mints = [9, 6, 6].map((d, i) => {
		const b = Buffer.alloc(82);
		if (i === 0) {
			b.writeUInt32LE(1);
			b.set(authority, 4);
		}
		b[44] = d;
		b[45] = 1;
		return encoded(spl, b);
	});
	const providers = {
		rpc: async (method: string) => {
			if (method === "getSlot") return 10 + lag;
			return {
				context: { slot: 10 },
				value:
					method === "getAccountInfo"
						? encoded(cp, pool)
						: [encoded(cp, pool), encoded(cp, config), ...vaults, ...mints],
			};
		},
		cg: async (path: string) =>
			path.endsWith("/trades") ? [{ type: "trade", attributes: {
				tx_hash: bs58.encode(Buffer.alloc(64, 1)), block_timestamp: new Date(Date.now() - 1000).toISOString(),
				from_token_address: m[0], to_token_address: m[1],
				from_token_amount: "0.000120", to_token_amount: "0.000098",
			} }] : path.startsWith("simple")
				? {
						attributes: {
							token_prices: { [token]: 2, [USDC]: 1 },
							last_trade_timestamp: {
								[token]: Date.now() / 1000 - age,
								[USDC]: Date.now() / 1000,
							},
						},
					}
				: {
						attributes: { address: id },
						relationships: {
							base_token: { data: { id: "solana_" + m[0] } },
							quote_token: { data: { id: "solana_" + m[1] } },
						},
					},
	};
	return { id, providers, pool };
}
for (const reverse of [false, true])
	test("three fee buckets and pool orientation " + reverse, async () => {
		const f = sample(reverse),
			v = await snapshot(f.id, f.providers);
		assert.equal(v.p.x, reverse ? 19949n : 9967n);
		assert.equal(v.p.y, reverse ? 9967n : 19949n);
		assert.equal(v.p.fee, 3000n);
		assert.equal(v.p.lock, 100n);
		assert.equal(v.evidence.baseToken, !reverse);
		assert.equal(v.evidence.activity.count, 1);
	});
test("wallet summary validates slots and keeps restricted balances out of the total", async () => {
	const owner = USDC;
	const info = { mint: USDC, owner, state: "initialized", tokenAmount: { amount: "125", decimals: 6 } };
	const account = (data: object) => ({
		account: { owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", data: { parsed: { info: data } } },
	});
	const balances = (slot: number) => async (method: string) => method === "getBalance"
		? { value: 1000, context: { slot: 100 } }
		: { value: [account(info), account({ ...info, state: "frozen" })], context: { slot } };
	assert.deepEqual(await walletSummary(owner, balances(102)), {
		solLamports: "1000", usdcAtomic: "125", solSlot: 100, tokenSlot: 102, excluded: 1,
	});
	await assert.rejects(() => walletSummary(owner, balances(165)), /snapshot/);
	await assert.rejects(
		() => readJson(new Response(" ".repeat(512 * 1024 + 1)), "Unavailable", "Wallet response too large"),
		/Wallet response too large/,
	);
});
test("stale marks, divergent slots, disabled swaps and creator fees", async () => {
	const f = sample(false, 350);
	assert.equal((await snapshot(f.id, f.providers)).p.tokenUsd, null);
	await assert.rejects(
		() => snapshot(f.id, sample(false, 0, 80).providers),
		/stale/,
	);
	f.pool[390] = 1;
	await assert.rejects(() => snapshot(f.id, f.providers), /Unsupported/);
	f.pool[390] = 0;
	f.pool[329] = 4;
	await assert.rejects(() => snapshot(f.id, f.providers), /Unsupported/);
});

test("fresh contract prices replace stale onchain reference marks", async () => {
	const f = sample(false, 350);
	const original = await snapshot(f.id, f.providers);
	const mint = original.evidence.mint;
	const result = await snapshot(f.id, {
		...f.providers,
		cg: async (path) => path.startsWith("simple/token_price/")
			? {
				[mint]: { usd: 3, last_updated_at: Date.now() / 1000 - 1 },
				[USDC]: { usd: 1, last_updated_at: Date.now() / 1000 - 1 },
			}
			: f.providers.cg(path),
	});
	assert.equal(result.p.tokenUsd, 3);
	assert.equal(result.p.usdcUsd, 1);
	assert.match(result.evidence.markSource, /contract USD price/);
});

test("recent direct swaps reconcile exact vault movements and skip ambiguous calls", async () => {
	const fixture = sample(false);
	const selected = await snapshot(fixture.id, fixture.providers);
	const { id, mint, tokenVault, quoteVault, activity } = selected.evidence;
	const tx = {
		slot: 9,
		transaction: {
			signatures: [activity.sample[0].signature],
			message: {
				accountKeys: [{ pubkey: tokenVault }, { pubkey: quoteVault }],
				instructions: [] as unknown[],
			},
		},
		meta: { err: null, preTokenBalances: [] as unknown[], postTokenBalances: [] as unknown[] },
	};
	const data = Buffer.alloc(24);
	createHash("sha256").update("global:swap_base_input").digest().copy(data, 0, 0, 8);
	data.writeBigUInt64LE(120n, 8);
	data.writeBigUInt64LE(90n, 16);
	const signer = bs58.encode(authority);
	const accounts = ["", signer, "", id, "", "", tokenVault, quoteVault, spl, spl, mint, USDC];
	const instruction = { programId: cp, data: bs58.encode(data), accounts };
	tx.transaction.message.instructions.push(instruction);
	const balance = (accountIndex: number, address: string, atomic: string) => ({
		accountIndex, mint: address, owner: signer, programId: spl, uiTokenAmount: { amount: atomic },
	});
	tx.meta.preTokenBalances = [balance(0, mint, "1000"), balance(1, USDC, "1000")];
	tx.meta.postTokenBalances = [balance(0, mint, "1120"), balance(1, USDC, "900")];
	const verified = await reconcileRecentTrades(selected, async () => tx);
	assert.equal(verified.matched, 1);
	assert.equal(verified.sample[0].inputDelta, "0");
	assert.equal(verified.sample[0].outputDelta, "2");
	tx.transaction.message.instructions.push(instruction);
	assert.equal((await reconcileRecentTrades(selected, async () => tx)).skipped, 1);
});
