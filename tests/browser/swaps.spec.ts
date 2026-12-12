import { expect, test } from "@playwright/test";
import { solMint, usdcMint } from "../../lib/trade-data";

const wbtc = { mint: "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij", symbol: "CBBTC", name: "Coinbase Wrapped BTC", decimals: 8, verified: true };
const orderFixture = {
	outAmount: "125000", minimumOutput: "120000", slippageBps: 50, router: "metis", priceImpact: 0.008,
	platformFeeBps: 0, networkFeeLamports: 5000, priorityFeeLamports: 500, rentFeeLamports: 0,
};

test("Solana token search, exact amount, and user approval before swap submission", async ({ page }) => {
	await page.addInitScript((walletAddress) => {
		window.addEventListener("wallet-standard:app-ready", (event) => {
			const account = { address: walletAddress, chains: ["solana:mainnet"], features: ["solana:signTransaction"] };
			(event as CustomEvent).detail.register({
				name: "Test wallet", chains: ["solana:mainnet"], accounts: [account],
				features: {
					"standard:connect": { connect: async () => ({ accounts: [account] }) },
					"solana:signTransaction": { signTransaction: async () => [{ signedTransaction: new Uint8Array([97, 98, 99]) }] },
				},
			});
		});
	}, solMint);
	await page.route("**/api/settings", (route) => route.fulfill({ json: { liveSwaps: true } }));
	await page.route("**/api/wallets/trading-summary", (route) => route.fulfill({ json: { solLamports: "1000000", usdcAtomic: "0" } }));
	await page.route("**/api/trade/tokens?*", (route) => route.fulfill({ json: [wbtc] }));
	await page.route("**/api/trade/tokens", (route) => route.fulfill({ json: [] }));
	await page.route("**/api/trade/order", (route) => {
		expect(route.request().postDataJSON()).toEqual({
			inputMint: usdcMint, outputMint: wbtc.mint, atomicAmount: "10000000", slippageBps: 50, owner: solMint,
		});
		return route.fulfill({ json: { ...orderFixture, transaction: "AQ==", token: "proof", expiresAt: Date.now() + 35_000 } });
	});
	let executions = 0;
	await page.route("**/api/trade/execute", (route) => {
		executions++;
		expect(route.request().postDataJSON()).toEqual({ token: "proof", signedTransaction: "YWJj" });
		return route.fulfill({ json: { status: "confirmed", outputAmount: "125000", signature: "fixture-signature" } });
	});
	await page.goto("/trade");
	await expect(page.getByText("Pay token mint")).toHaveCount(0);
	await expect(page.getByText(solMint, { exact: true })).toHaveCount(0);
	await page.getByRole("button", { name: "Receive token SOL" }).click();
	await page.getByRole("searchbox").fill(wbtc.mint);
	await page.getByRole("button", { name: "Find token" }).click();
	await page.getByRole("button", { name: /CBBTC Coinbase Wrapped BTC/ }).click();
	await expect(page.getByRole("heading", { name: "USDC / CBBTC" })).toBeVisible();
	await page.getByRole("button", { name: "Connect wallet" }).click();
	await page.getByRole("button", { name: "Test wallet", exact: true }).click();
	await page.getByRole("button", { name: "Live swap", exact: true }).click();
	await page.getByRole("button", { name: "Review live swap" }).click();
	await expect(page.getByRole("heading", { name: "0.00125 CBBTC" })).toBeVisible();
	expect(executions).toBe(0);
	await page.getByRole("button", { name: "Sign and submit swap" }).click();
	await expect(page.getByText("Swap confirmed")).toBeVisible();
	await expect(page.getByText("Received 0.00125 CBBTC")).toBeVisible();
	expect(executions).toBe(1);
	await page.route("**/api/liquidity/pools?*", (route) => route.fulfill({ json: [{
		id: "Q2sPHPdUWFMg7M7wwrQKLrn619cAucfRsmhVJffodSp", lpMint: usdcMint, pair: "USDC / CBBTC",
		tvl: 10000, volume24h: 50000, feeRate: 0.0025, lpFeeShare: 0.84, lpFees24h: 105, usdcPair: true,
	}] }));
	await page.route("**/api/liquidity/position", (route) => route.fulfill({ json: { units: "500", decimals: 2, share: 0.05 } }));
	await page.route("**/api/wallets/activity", (route) => route.fulfill({ json: [
		{ signature: "fixture-activity", failed: false, slot: 100, timestamp: null },
	] }));
	await page.getByRole("button", { name: "Pools for USDC / CBBTC" }).click();
	await expect(page.getByRole("cell", { name: "84%" })).toBeVisible();
	await page.getByRole("button", { name: "Review", exact: true }).click();
	await expect(page.getByRole("link", { name: /Add liquidity on Raydium/ })).toHaveAttribute("href", /pool_id=/);
	await page.getByRole("button", { name: "Check my LP position" }).click();
	await expect(page.getByText("$5.25")).toBeVisible();
	await page.getByRole("button", { name: "Watch wallet activity" }).click();
	await expect(page.getByRole("cell", { name: "Confirmed", exact: true })).toBeVisible();
});

test("wallet picker filters by Solana network and routes Devnet reads separately", async ({ page }) => {
	await page.addInitScript((address) => {
		window.addEventListener("wallet-standard:app-ready", (event) => {
			for (const [name, chain] of [["Mainnet Wallet", "solana:mainnet"], ["Devnet Wallet", "solana:devnet"]]) {
				const account = { address, chains: [chain], features: [] };
				(event as CustomEvent).detail.register({
					name, chains: [chain], accounts: [account],
					features: { "standard:connect": { connect: async () => ({ accounts: [account] }) } },
				});
			}
		});
	}, solMint);
	await page.route("**/api/wallets/trading-summary", (route) => {
		expect(route.request().postDataJSON()).toEqual({ owner: solMint, network: "devnet" });
		return route.fulfill({ json: { solLamports: "2000000000", tokens: [], tokensPartial: false } });
	});
	await page.route("**/api/wallets/activity", (route) => {
		expect(route.request().postDataJSON()).toEqual({ owner: solMint, network: "devnet" });
		return route.fulfill({ json: [] });
	});
	await page.goto("/trade");
	await page.getByRole("button", { name: "Connect wallet", exact: true }).click();
	await expect(page.getByRole("button", { name: "Mainnet Wallet", exact: true })).toBeVisible();
	await page.getByLabel("Solana network").selectOption("devnet");
	await expect(page.getByRole("heading", { name: "Solana test account" })).toBeVisible();
	await expect(page.getByRole("link", { name: "Liquidity pools" })).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Mainnet Wallet", exact: true })).toHaveCount(0);
	await page.getByRole("button", { name: "Devnet Wallet", exact: true }).click();
	await expect(page.getByText(/Devnet balance.*2.00 SOL/)).toBeVisible();
	await expect(page.getByText("No positive Devnet token balances.")).toBeVisible();
	await expect(page.getByRole("link", { name: /Wallet on Solana Explorer/ })).toHaveAttribute("href", /cluster=devnet$/);
	await expect(page.getByRole("region", { name: "Swap ticket" })).toHaveCount(0);
	await page.getByRole("button", { name: "Watch wallet activity" }).click();
	await expect(page.getByText("No recent confirmed transactions.")).toBeVisible();
	await page.getByLabel("Solana network").selectOption("mainnet");
	await expect(page.getByRole("button", { name: "Connect wallet", exact: true })).toBeVisible();
});

test("Devnet inspection recovers after RPC errors, preserves exact amounts and clears the account", async ({ page }) => {
	let reads = 0;
	await page.route("**/api/wallets/trading-summary", route => {
		expect(route.request().postDataJSON()).toEqual({ owner: solMint, network: "devnet" });
		if (++reads === 1) return route.fulfill({ status: 503, json: { error: "RPC unavailable" } });
		return route.fulfill({ json: {
			solLamports: "1", tokensPartial: true,
			tokens: [{ mint: wbtc.mint, amount: "999999999999999999", decimals: 9, program: "Token-2022" }],
		} });
	});
	await page.goto("/trade");
	await page.getByLabel("Solana network").selectOption("devnet");
	await page.getByLabel(/view a public Devnet account/).fill(solMint);
	await page.getByRole("button", { name: "View account" }).click();
	await expect(page.getByText(/Wallet balance unavailable/)).toBeVisible();
	await page.getByRole("button", { name: "Refresh balances" }).click();
	await expect(page.getByText(/Devnet balance.*0.000000001 SOL/)).toBeVisible();
	await expect(page.getByText(/Some Devnet token balances/)).toBeVisible();
	const table = page.getByRole("table", { name: "Devnet token balances" });
	await expect(table.getByRole("cell", { name: "999999999.999999999" })).toBeVisible();
	await expect(table.getByRole("link")).toHaveAttribute("href", "https://explorer.solana.com/address/" + wbtc.mint + "?cluster=devnet");
	await page.getByRole("button", { name: "Clear account" }).click();
	await expect(table).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Watch wallet activity" })).toHaveCount(0);
});

test("dual-network wallet supports read-only Devnet when the active account lists Mainnet", async ({ page }) => {
	await page.addInitScript(address => {
		window.addEventListener("wallet-standard:app-ready", event => {
			const account = { address, chains: ["solana:mainnet"], features: [] };
			(event as CustomEvent).detail.register({
				name: "Dual wallet", chains: ["solana:mainnet", "solana:devnet"], accounts: [account],
				features: { "standard:connect": { connect: async () => ({ accounts: [account] }) } },
			});
		});
	}, solMint);
	await page.route("**/api/wallets/trading-summary", route => {
		expect(route.request().postDataJSON().network).toBe("devnet");
		return route.fulfill({ json: { solLamports: "0", tokens: [], tokensPartial: false } });
	});
	await page.goto("/trade");
	await page.getByLabel("Solana network").selectOption("devnet");
	await page.getByRole("button", { name: "Connect wallet" }).click();
	await page.getByRole("button", { name: "Dual wallet" }).click();
	await expect(page.getByText(/Your wallet network stays unchanged/)).toBeVisible();
	await expect(page.getByText(/Devnet balance.*0.00 SOL/)).toBeVisible();
	await expect(page.getByRole("button", { name: "Live swap" })).toHaveCount(0);
});

test("Jupiter token search and paper quote use real market data", async ({ page }) => {
	test.skip(process.env.UV_VERIFY_TRADE_LIVE !== "1", "Set UV_VERIFY_TRADE_LIVE=1 to check Jupiter’s read-only API.");
	test.setTimeout(60_000);
	await page.goto("/trade");
	await page.getByRole("button", { name: "Receive token SOL" }).click();
	await page.getByRole("searchbox").fill(solMint);
	await page.getByRole("button", { name: "Find token" }).click();
	await page.getByRole("list", { name: "Matching Solana tokens" })
		.getByRole("button", { name: /^SOL\b/ }).click({ timeout: 20_000 });
	await page.getByRole("button", { name: "Review paper quote" }).click();
	await expect(page.getByText("PAPER QUOTE", { exact: true })).toBeVisible({ timeout: 20_000 });
	await expect(page.getByText(/Estimated output · Minimum/)).toBeVisible();
	await page.getByRole("button", { name: "Pools for USDC / SOL" }).click();
	await expect(page.getByRole("table", { name: "Raydium CPMM pools" })).toBeVisible({ timeout: 20_000 });
	await expect(page.getByRole("cell", { name: "84%", exact: true }).first()).toBeVisible();
});
