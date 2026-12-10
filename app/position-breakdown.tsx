import type { Policy, Pool, replay } from "../lib/engine";

type Scenario = ReturnType<typeof replay>;
type Receipt = {
	role: string;
	policy: Policy;
	pool: Pick<Pool, "decimals" | "lpDecimals">;
	baseline: Scenario;
	stress: Scenario;
};
const wholeNumber = new Intl.NumberFormat("en-US");

function formatted(value: bigint | string, decimals: number) {
	const atomic = BigInt(value);
	const absolute = atomic < 0n ? -atomic : atomic;
	const divisor = 10n ** BigInt(decimals);
	const fraction = (absolute % divisor).toString().padStart(decimals, "0").replace(/0+$/, "");
	return (atomic < 0n ? "−" : "") + wholeNumber.format(absolute / divisor) + (fraction ? "." + fraction : "");
}

function flows(scenario: Scenario, policy: Policy) {
	const redemption = scenario.ledger.find((step) => step.step === "Your LP redemption");
	const sales = scenario.ledger.filter((step) => step.step === "Your token sale");
	const tokenReleased = redemption ? BigInt(redemption.after.token) - BigInt(redemption.before.token) : 0n;
	const cashReleased = redemption ? BigInt(redemption.after.usdc) - BigInt(redemption.before.usdc) : 0n;
	const tokensSold = sales.reduce((sum, step) => sum + BigInt(step.before.token) - BigInt(step.after.token), 0n);
	const saleCash = sales.reduce((sum, step) => sum + BigInt(step.after.usdc) - BigInt(step.before.usdc), 0n);
	return { tokenReleased, cashReleased, saleCash, tokensSold, tokensLeft: BigInt(policy.token) + tokenReleased - tokensSold };
}

export function PositionBreakdown({ receipt }: { receipt: Receipt }) {
	if (receipt.role !== "LP" && receipt.role !== "Treasury") return null;
	const { policy, baseline, stress, pool } = receipt;
	const isTreasury = receipt.role === "Treasury";
	const a = flows(baseline, policy);
	const b = flows(stress, policy);
	const rows: [string, bigint | string, bigint | string, number][] = isTreasury ? [
		["Starting cash (USDC)", policy.cash, policy.cash, 6],
		["LP redemption proceeds (USDC)", a.cashReleased, b.cashReleased, 6],
		["Token sale proceeds (USDC)", a.saleCash, b.saleCash, 6],
		["Cost buffer (USDC)", -BigInt(policy.buffer), -BigInt(policy.buffer), 6],
		["Cash after buffer (USDC)", baseline.net, stress.net, 6],
	] : [
		["LP units redeemed", policy.burn, policy.burn, pool.lpDecimals],
		["LP units remaining", BigInt(policy.lp) - BigInt(policy.burn), BigInt(policy.lp) - BigInt(policy.burn), pool.lpDecimals],
		["Token units released", a.tokenReleased, b.tokenReleased, pool.decimals],
		["USDC released", a.cashReleased, b.cashReleased, 6],
		["Token units sold", a.tokensSold, b.tokensSold, pool.decimals],
		["Token units remaining", a.tokensLeft, b.tokensLeft, pool.decimals],
	];
	const liquidityEffect = BigInt(stress.net) - BigInt(baseline.net);
	return <section className="position-breakdown" aria-labelledby="position-breakdown-title">
		<div className="position-breakdown-heading">
			<div>
				<h3 id="position-breakdown-title">{isTreasury ? "Treasury cash bridge" : "LP redemption breakdown"}</h3>
				<p>{isTreasury
					? "Cash target · " + formatted(policy.floor, 6) + (policy.usdFloor ? " USD" : " USDC")
					: "Trace how the position changes when you redeem LP units and sell tokens."}</p>
			</div>
			<p className="position-impact"><span>Stress effect on cash</span> <strong>{liquidityEffect > 0n ? "+" : ""}{formatted(liquidityEffect, 6)} USDC</strong></p>
		</div>
		<div className="scroll">
			<table aria-labelledby="position-breakdown-title">
				<thead><tr><th scope="col">{isTreasury ? "Cash component" : "Position change"}</th><th scope="col">Baseline</th><th scope="col">Stress</th></tr></thead>
				<tbody>{rows.map(([label, normal, stressed, decimals]) => <tr key={label}>
					<th scope="row">{label}</th><td>{formatted(normal, decimals)}</td><td>{formatted(stressed, decimals)}</td>
				</tr>)}</tbody>
			</table>
		</div>
	</section>;
}
