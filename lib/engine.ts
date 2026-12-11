export const VERSION = "cpmm-2";
const MAX = (1n << 64n) - 1n;
export function amount(s: unknown, label: string): bigint {
	if (
		typeof s !== "string" ||
		!/^(0|[1-9]\d{0,19})$/.test(s) ||
		BigInt(s) > MAX
	)
		throw Error("Invalid atomic amount for " + label);
	return BigInt(s);
}
export type Pool = {
	x: bigint;
	y: bigint;
	s: bigint;
	lock: bigint;
	fee: bigint;
	protocol: bigint;
	fund: bigint;
	decimals: number;
	lpDecimals: number;
	tokenUsd: number | null;
	usdcUsd: number | null;
};
export const practice: Pool = {
	x: 1100000000n,
	y: 1100000000n,
	s: 1100000000n,
	lock: 100000000n,
	fee: 0n,
	protocol: 0n,
	fund: 0n,
	decimals: 6,
	lpDecimals: 6,
	tokenUsd: 1,
	usdcUsd: 1,
};
export type Policy = {
	token: string;
	cash: string;
	lp: string;
	burn: string;
	floor: string;
	buffer: string;
	withdrawBps: number;
	sellBps: number;
	earlier: string;
	cap: number;
	usdFloor: boolean;
	haircut: number;
};
export const defaults: Policy = {
	token: "0",
	cash: "0",
	lp: "100000000",
	burn: "100000000",
	floor: "187000000",
	buffer: "0",
	withdrawBps: 5000,
	sellBps: 10000,
	earlier: "0",
	cap: 10000,
	usdFloor: false,
	haircut: 0,
};

type Ratio = { numerator: bigint; denominator: bigint };

function decimalRatio(value: number | null): Ratio | null {
	if (value === null || !Number.isFinite(value) || value <= 0) return null;
	const [decimal, exponent = "0"] = value.toString().split("e");
	const [whole, fraction = ""] = decimal.split(".");
	const power = Number(exponent) - fraction.length;
	const coefficient = BigInt(whole + fraction);
	return power >= 0
		? { numerator: coefficient * 10n ** BigInt(power), denominator: 1n }
		: { numerator: coefficient, denominator: 10n ** BigInt(-power) };
}

function displayRatio(numerator: bigint, denominator: bigint): number | null {
	const digits = (numerator < 0n ? -numerator : numerator).toString();
	const divisor = denominator.toString();
	const leading = digits.slice(0, 16);
	const divisorLeading = divisor.slice(0, 16);
	const value = Number(leading) / Number(divisorLeading) *
		10 ** ((digits.length - leading.length) - (divisor.length - divisorLeading.length));
	return Number.isFinite(value) ? (numerator < 0n ? -value : value) : null;
}

function receiptRatio(ratio: Ratio | null) {
	return ratio && { numerator: String(ratio.numerator), denominator: String(ratio.denominator) };
}

export function replay(p: Pool, i: Policy, stress: boolean, sellFirst = false) {
	const unit = 1000000n;
	let { x, y, s } = p;
	let token = amount(i.token, "token"),
		cash = amount(i.cash, "USDC"),
		lp = amount(i.lp, "LP");
	const burn = amount(i.burn, "redemption"),
		floor = amount(i.floor, "floor"),
		buffer = amount(i.buffer, "buffer"),
		earlier = amount(i.earlier, "earlier sale");
	for (const b of [i.withdrawBps, i.sellBps, i.cap, i.haircut])
		if (!Number.isInteger(b) || b < 0 || b > 10000)
			throw Error("Percentages must be between 0 and 100");
	if (
		typeof i.usdFloor !== "boolean" ||
		x <= 0n ||
		y <= 0n ||
		lp + p.lock > s ||
		burn > lp ||
		p.fee >= unit ||
		p.protocol + p.fund > unit
	)
		throw Error("Insufficient inventory or unsupported pool");
	const ledger: Array<{
		step: string;
		before: ReturnType<typeof state>;
		after: ReturnType<typeof state>;
		fee: string;
		excluded: string;
	}> = [];
	let outsideToken = stress ? earlier : 0n,
		outsideCash = 0n,
		fees = 0n,
		tradeFees = 0n,
		sold = 0n,
		received = 0n;
	const state = () => ({
		x: String(x),
		y: String(y),
		s: String(s),
		token: String(token),
		usdc: String(cash),
		lp: String(lp),
		outsideToken: String(outsideToken),
		outsideCash: String(outsideCash),
		excludedFees: String(fees),
	});
	function redeem(q: bigint, outside: boolean) {
		if (!q) return;
		const before = state(),
			a = (x * q) / s,
			b = (y * q) / s;
		if (!a || !b) throw Error("Redemption is below one atomic unit");
		x -= a;
		y -= b;
		s -= q;
		if (outside) {
			outsideToken += a;
			outsideCash += b;
		} else {
			if (token + a > MAX || cash + b > MAX)
				throw Error("Wallet balance exceeds the supported atomic range");
			token += a;
			cash += b;
			lp -= q;
		}
		ledger.push({
			step: outside ? "Outside LP withdrawal" : "Your LP redemption",
			before,
			after: state(),
			fee: "0",
			excluded: "0",
		});
	}
	function sell(q: bigint, outside: boolean) {
		if (!q) return;
		const before = state(),
			fee = (q * p.fee + unit - 1n) / unit,
			n = q - fee,
			out = (y * n) / (x + n);
		if (!out) throw Error("Sale is below one atomic unit of output");
		const excluded = (fee * p.protocol) / unit + (fee * p.fund) / unit;
		if (x + q - excluded > MAX) throw Error("Reserve exceeds protocol range");
		fees += excluded;
		x += q - excluded;
		y -= out;
		if (outside) {
			outsideToken -= q;
			outsideCash += out;
		} else {
			if (cash + out > MAX)
				throw Error("Wallet balance exceeds the supported atomic range");
			token -= q;
			cash += out;
			sold += q;
			received += out;
			tradeFees += fee;
		}
		ledger.push({
			step: outside ? "Earlier outside sale" : "Your token sale",
			before,
			after: state(),
			fee: String(fee),
			excluded: String(excluded),
		});
	}
	if (stress)
		redeem(((s - lp - p.lock) * BigInt(i.withdrawBps)) / 10000n, true);
	const beforeOutsideSale = { token: x, quote: y };
	if (stress) sell(earlier, true);
	const marketImpact = {
		numerator: y * beforeOutsideSale.token,
		denominator: x * beforeOutsideSale.quote,
	};
	const shock = displayRatio(marketImpact.numerator, marketImpact.denominator) ?? 0;
	const sellShare = (t: bigint) =>
		sell((t * BigInt(i.sellBps)) / 10000n, false);
	const held = token;
	if (sellFirst) sellShare(held);
	const beforeBurn = token;
	redeem(burn, false);
	sellShare(sellFirst ? token - beforeBurn : token);
	const tokenPrice = decimalRatio(p.tokenUsd);
	const quotePrice = decimalRatio(p.usdcUsd);
	const price = tokenPrice && quotePrice ? {
		numerator: tokenPrice.numerator * quotePrice.denominator * marketImpact.numerator,
		denominator: tokenPrice.denominator * quotePrice.numerator * marketImpact.denominator,
	} : null;
	const reference = sold && price ? {
		numerator: price.numerator * sold * unit,
		denominator: price.denominator * 10n ** BigInt(p.decimals),
	} : null;
	const saleCost = reference ? {
		numerator: (reference.numerator - received * reference.denominator) * 10000n,
		denominator: reference.numerator,
	} : null;
	const mark = price && displayRatio(price.numerator, price.denominator);
	const cost = saleCost && displayRatio(saleCost.numerator, saleCost.denominator);
	const net = cash - buffer;
	const haircut = BigInt(stress ? i.haircut : 0);
	const floorDelta = i.usdFloor
		? quotePrice && {
			numerator: net * quotePrice.numerator * (10000n - haircut) - floor * quotePrice.denominator * 10000n,
			denominator: unit * quotePrice.denominator * 10000n,
		}
		: { numerator: net - floor, denominator: unit };
	const delta = floorDelta && displayRatio(floorDelta.numerator, floorDelta.denominator);
	const verdict =
		!floorDelta || (sold > 0n && !saleCost)
			? "Evidence incomplete"
			: floorDelta.numerator < 0n
				? "Below cash floor"
				: saleCost && saleCost.numerator > BigInt(i.cap) * saleCost.denominator
					? "Cost cap exceeded"
					: "Conditions met";
	return {
		cash: String(cash),
		net: String(net),
		delta,
		cost,
		verdict,
		ledger,
		mark,
		shock,
		calculation: {
			tokenSoldAtomic: String(sold),
			tradeFeeTokenAtomic: String(tradeFees),
			saleProceedsUsdcAtomic: String(received),
			tokenUsd: receiptRatio(tokenPrice),
			usdcUsd: receiptRatio(quotePrice),
			outsideSalePriceMultiplier: receiptRatio(marketImpact),
			referenceUsdcPerToken: receiptRatio(price),
			referenceUsdcAtomic: receiptRatio(reference),
			saleCostBps: receiptRatio(saleCost),
		},
	};
}
