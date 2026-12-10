import { snapshot, rpcRequest, coinGeckoRequest } from "../lib/providers.ts";
import { defaults, replay } from "../lib/engine.ts";

// Operator-only probe. Each invocation checks one pool with at most four CoinGecko requests.
const id = process.env.LIVE_POOL_ADDRESS;
if (!id) throw Error("Set LIVE_POOL_ADDRESS for the candidate pool.");
process.env.DATA_MODE = "live";
process.env.SOLANA_RPC_URL ||= "https://api.mainnet-beta.solana.com";
let calls = 0;
const {p, evidence} = await snapshot(id, { rpc: rpcRequest, cg: async (path: string) => {
	if (++calls > 4) throw Error("Probe request budget reached");
	const response = await coinGeckoRequest(path);
	if (!response.ok) throw Error("CoinGecko pool probe returned HTTP " + response.status);
	const body = await response.json();
	return body.data ?? body;
}});
const units = p.s / 1000n;
const policy = {...defaults, lp:String(units), burn:String(units), floor:"0"};
const baseline = replay(p,policy,false), stress = replay(p,policy,true);
console.log(JSON.stringify({provider:"CoinGecko Pro and Solana RPC",evidence,policy,baselineUSDCAtomic:baseline.cash,stressUSDCAtomic:stress.cash,baselineVerdict:baseline.verdict,stressVerdict:stress.verdict}));
if (p.tokenUsd === null || p.usdcUsd === null) {
	console.error("Fresh USD marks are missing for this pool or its quote asset.");
	process.exitCode = 1;
}
