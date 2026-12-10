import assert from "node:assert/strict";
import test from "node:test";
import bs58 from "bs58";
import { CPMM } from "../lib/providers.ts";
import { liquidityPools, liquidityPosition, walletActivity } from "../lib/solana-markets.ts";
import { solMint, usdcMint } from "../lib/trade-data.ts";

const pool = "47hq28mcL7q5GhBg7epyGF2dnuJd4MKFt8QhT7CzYUp4";
const lpMint = "7QwB6ESUMKRLZzJWcCsAvjn26Frorhb6sg9HV8xcKKuG";

test("liquidity directory filters to exact CPMM pairs and computes the LP fee share", async () => {
	const indexer = async (url: URL | RequestInfo) => {
		const request = new URL(String(url));
		assert.equal(request.origin, "https://api-v3.raydium.io");
		assert.equal(request.pathname, "/pools/info/mint");
		assert.deepEqual([request.searchParams.get("mint1"), request.searchParams.get("mint2")], [usdcMint, solMint]);
		const row = {
			id: pool, programId: CPMM, mintA: { address: solMint, symbol: "WSOL" }, mintB: { address: usdcMint, symbol: "USDC" },
			lpMint: { address: lpMint }, config: { tradeFeeRate: 2500, protocolFeeRate: 120000, fundFeeRate: 40000 },
			day: { volume: 50000, volumeFee: 125 }, tvl: 200000,
		};
		return Response.json({ success: true, data: { data: [
			{ ...row, programId: solMint }, { ...row, mintB: { address: pool, symbol: "OTHER" } }, row,
		] } });
	};
	assert.deepEqual(await liquidityPools(solMint, usdcMint, indexer), [{
		id: pool, lpMint, pair: "SOL / USDC", tvl: 200000, volume24h: 50000,
		feeRate: 0.0025, lpFeeShare: 0.84, lpFees24h: 105, usdcPair: true,
	}]);
});

test("LP unit lookup counts only accounts for the requested wallet and mint", async () => {
	const read = async (method: string, params: unknown[]) => {
		if (method === "getTokenSupply") {
			assert.equal(params[0], lpMint);
			return { context: { slot: 100 }, value: { amount: "10000", decimals: 2 } };
		}
		assert.equal(params[0], solMint);
		const row = (owner: string) => ({ account: { data: { parsed: { info: {
			owner, mint: lpMint, state: "initialized", tokenAmount: { amount: "500", decimals: 2 },
		} } } } });
		return { context: { slot: 102 }, value: [row(solMint), row(usdcMint)] };
	};
	assert.deepEqual(await liquidityPosition(solMint, lpMint, read), { units: "500", decimals: 2, share: 0.05 });
});

test("wallet activity projects confirmed transactions and separate failure status", async () => {
	const signature = bs58.encode(new Uint8Array(64).fill(2));
	const read = async (method: string, params: unknown[]) => {
		assert.equal(method, "getSignaturesForAddress");
		assert.equal(params[0], solMint);
		return [{ signature, slot: 100, blockTime: null, err: { InstructionError: [0, "Failure"] } }, { signature: "invalid" }];
	};
	assert.deepEqual(await walletActivity(solMint, read), [{ signature, failed: true, slot: 100, timestamp: null }]);
});
