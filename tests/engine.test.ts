import test from "node:test";
import assert from "node:assert/strict";
import { practice, defaults, replay, amount } from "../lib/engine.ts";
test("independent worked example and target crossing", () => {
	const a = replay(practice, defaults, false),
		b = replay(practice, defaults, true);
	assert.equal(a.cash, "190909090");
	assert.equal(b.cash, "184615384");
	assert.equal(b.delta?.toFixed(2), "-2.38");
	assert.equal(a.verdict, "Conditions met");
	assert.equal(b.verdict, "Below cash floor");
	assert.deepEqual(a.ledger[0].after.usdc, b.ledger[1].after.usdc);
});
test("withdrawals preserve lock and cannot spend outside cash", () => {
	const r = replay(practice, { ...defaults, withdrawBps: 10000 }, true);
	assert.equal(r.ledger.at(-1)?.after.s, "100000000");
	assert.equal(r.ledger[0].after.usdc, "0");
	assert.throws(() =>
		replay(practice, { ...defaults, burn: "100000001" }, false),
	);
});
test("fee shares, token and cash conservation across every step", () => {
	const p = { ...practice, fee: 3000n, protocol: 120000n, fund: 40000n };
	const r = replay(p, { ...defaults, earlier: "100000000" }, true);
	for (const l of r.ledger) {
		for (const a of [l.before, l.after]) {
			assert.equal(
				BigInt(a.x) +
					BigInt(a.token) +
					BigInt(a.outsideToken) +
					BigInt(a.excludedFees),
				p.x + 100000000n,
			);
			assert.equal(BigInt(a.y) + BigInt(a.usdc) + BigInt(a.outsideCash), p.y);
		}
	}
	assert.equal(r.ledger[1].fee, "300000");
	assert.equal(r.ledger[1].excluded, "48000");
	assert.ok(r.shock < 1);
});
test("outside sale has funded inventory and large cash floors use atomic precision", () => {
	const scenario = replay(practice, { ...defaults, earlier: "100000000", withdrawBps: 0 }, true);
	assert.equal(scenario.ledger[0].before.outsideToken, "100000000");
	assert.equal(scenario.ledger[0].after.outsideToken, "0");
	const large = replay(practice, { ...defaults, lp:"0", burn:"0", cash:"9007199254740992", floor:"9007199254740993" }, false);
	assert.equal(large.verdict, "Below cash floor");
	assert.throws(() => replay(practice, { ...defaults, cash: "18446744073709551615" }, false), /Wallet balance exceeds/);
});
test("missing marks, alternate schedules and bounded inputs", () => {
	assert.equal(
		replay({ ...practice, tokenUsd: null }, defaults, true).verdict,
		"Evidence incomplete",
	);
	const i = { ...defaults, token: "50000000" };
	assert.notEqual(
		replay(practice, i, true, true).cash,
		replay(practice, i, true).cash,
	);
	for (const s of ["-1", "1e2", "18446744073709551616", 1, null])
		assert.throws(() => amount(s, "test"));
	assert.throws(() => replay(practice, { ...defaults, sellBps: 10001 }, true));
	assert.throws(() =>
		replay({ ...practice, fee: 999999n }, { ...defaults, earlier: "1" }, true),
	);
});
test("USD haircut and cash buffer affect final threshold", () => {
	const r = replay(
		practice,
		{ ...defaults, usdFloor: true, haircut: 500, buffer: "1000000" },
		true,
	);
	assert.equal(r.net, "183615384");
	assert.ok(r.delta! < -12);
});
