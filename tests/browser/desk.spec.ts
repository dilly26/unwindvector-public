import { test, expect } from "@playwright/test";
async function enterPosition(page: import("@playwright/test").Page, role: "Trade" | "LP" | "Treasury" = "Treasury") {
	await page.getByLabel("Token holdings").fill(role === "Trade" ? "100" : "0");
	if (role !== "Trade") {
		await page.getByLabel("LP units held").fill("100");
		await page.getByLabel("LP units to redeem").fill("100");
	}
	await page.getByLabel("Cash floor (USDC)").fill("187");
	await page.getByLabel("Outside LP withdrawal (%)").fill("50");
	await page.getByLabel("Maximum sale cost (%)").fill("100");
}
test("guest treasury, editable receipt, trader and LP", async ({ page }) => {
	await page.goto("/");
	if (process.env.CAPTURE_DOCS) {
		await page.locator(".art img").waitFor();
		await page.screenshot({ path: "docs/desk.png" });
	}
	await page.getByRole("button", { name: "Practice example" }).click();
	await expect(page.getByLabel("Cash floor (USDC)", { exact: true })).toHaveValue("");
	await enterPosition(page);
	const run = page.getByRole("button", { name: "Run preview" });
	await run.click();
	await expect(page.getByText("190.91", { exact: true }).first()).toBeVisible();
	await expect(page.getByText(/Short by 2.38/)).toBeVisible();
	await expect(page.getByRole("heading", { name: "Treasury cash bridge" })).toBeVisible();
	if (process.env.CAPTURE_DOCS)
		await page.locator(".results").screenshot({ path: "docs/comparison.png" });
	await page.getByLabel("Cash floor (USDC)", { exact: true }).fill("180");
	await run.click();
	await expect(page.getByText(/Cushion of 4.62/)).toBeVisible();
	await page.getByRole("button", { name: /Spot trader/ }).click();
	await page.getByRole("button", { name: "Load worked example" }).click();
	await expect(page.getByLabel("Token holdings")).toHaveValue("100");
	await run.click();
	await expect(page.getByText(/Tested sizes/)).toBeVisible();
	await page.getByRole("button", { name: /Liquidity provider/ }).click();
	await enterPosition(page, "LP");
	await page.getByLabel("LP units to redeem").fill("10");
	await page.getByRole("button", { name: "Redeem full LP balance in preview" }).click();
	await expect(page.getByLabel("LP units to redeem")).toHaveValue("100");
	await run.click();
	await expect(page.getByText(/Short by 2.38/)).toBeVisible();
	await expect(page.getByRole("heading", { name: "LP redemption breakdown" })).toBeVisible();
});
test("mobile guest and live outage remain distinct", async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 800 });
	await page.goto("/");
	await expect(page.getByText("CoinGecko pool discovery is disabled on this server.", { exact: false })).toBeVisible();
	await expect(page.getByRole("link", { name: "Raydium pool directory" })).toHaveAttribute("href", "/trade#liquidity");
	await page.getByRole("button", { name: "Choose a live pool" }).click();
	await expect(page.getByText("Live Unwind Preview needs a configured Solana RPC", { exact: false })).toBeVisible();
	await page.getByRole("button", { name: "Run preview" }).click();
	await expect(
		page.getByRole("alert").filter({ hasText: "Choose a verified live pool" }),
	).toBeVisible();
	await expect(page.getByText("Exit comparison")).toHaveCount(0);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
		360,
	);
});
test("reject cross-origin and mixed mode submissions", async ({ request }) => {
	expect((await request.post("/api/rehearsals", { data: {} })).status()).toBe(
		403,
	);
	const r = await request.post("/api/rehearsals", {
		headers: { origin: "http://localhost:3100", "x-uv-request": "1" },
		data: { mode: "unknown", role: "Trade" },
	});
	expect(r.status()).toBe(422);
	expect(r.headers()["cache-control"]).toContain("no-store");
	const alias = await request.post("http://127.0.0.1:3100/api/rehearsals", {
		headers: { origin: "http://127.0.0.1:3100", "x-uv-request": "1" },
		data: { mode: "unknown", role: "Trade" },
	});
	expect(alias.status()).toBe(422);
});
test("production pages use fresh script nonces and reject invalid request bodies", async ({ page, request }) => {
	const violations: string[] = [];
	page.on("console", (message) => {
		if (/violates.*script-src/i.test(message.text())) violations.push(message.text());
	});
	const first = await page.goto("/");
	const second = await request.get("/trade");
	const nonce = /'nonce-([^']+)'/.exec(first?.headers()["content-security-policy"] ?? "")?.[1];
	expect(nonce).toBeTruthy();
	expect(first?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
	expect(first?.headers()["x-frame-options"]).toBe("DENY");
	expect(first?.headers()["x-content-type-options"]).toBe("nosniff");
	expect(second.headers()["content-security-policy"]).toContain("'nonce-");
	expect(second.headers()["content-security-policy"]).not.toContain(nonce);
	expect(await page.locator("script[nonce]").first().evaluate((element: HTMLScriptElement) => element.nonce)).toBe(nonce);
	await page.getByRole("button", { name: "Practice example" }).click();
	await enterPosition(page);
	await page.getByRole("button", { name: "Run preview" }).click();
	await expect(page.getByText("Exit comparison")).toBeVisible();
	expect(violations).toEqual([]);
	const headers = { origin: "http://localhost:3100", "x-uv-request": "1", "content-type": "application/json" };
	for (const [data, status] of [["{", 400], ["[]", 400], [" ".repeat(65537), 413]] as const)
		expect((await request.post("/api/rehearsals", { headers, data })).status()).toBe(status);
	expect((await request.post("/api/rehearsals", {
		headers: { ...headers, "content-type": "application/json-invalid" }, data: "{}",
	})).status()).toBe(415);
});
test("edited values and hidden advanced inputs can be corrected", async ({page}) => {
	await page.goto("/");
	await page.getByRole("button", {name:"Practice example"}).click();
	await page.getByRole("button", {name:/Spot trader/}).click();
	await enterPosition(page, "Trade");
	await page.getByLabel("Token holdings").fill("0.000003");
	await page.getByLabel("Cash floor (USDC)").fill("0");
	await page.getByRole("button", {name:"Run preview"}).click();
	await expect(page.getByText("Exit comparison")).toBeVisible();
	await expect(page.locator(".results p").filter({hasText:"Below one atomic unit of output"})).toBeVisible();
	await page.getByLabel("Token holdings").fill("25.5");
	await page.getByRole("button", {name:"Run preview"}).click();
	await expect(page.getByText(/Tested sizes/)).toContainText("25.500000");
	await page.getByText("Advanced assumptions").click();
	await page.getByLabel("Cost buffer (USDC)").fill("");
	await page.getByText("Advanced assumptions").click();
	await page.getByRole("button", {name:"Run preview"}).click();
	await expect(page.locator(".error")).toContainText("decimal amount");
});
test("practice examples and wallet balances stay scoped to the selected position", async ({page}) => {
	await page.route("**/api/settings", route => route.fulfill({json:{pool:"demo-pool",saving:false,livePreviewEnabled:true}}));
	await page.route("**/api/wallets/read", route => route.fulfill({json:{
		token:"1230000", lp:"700", cash:"3000000", tokenDecimals:6, lpDecimals:2, slot:1, scope:"Test",
	}}));
	await page.goto("/");
	await page.getByRole("button", { name: "Load worked example" }).click();
	await page.getByRole("checkbox", { name: "Use a USD-equivalent floor" }).check();
	await page.getByRole("button", { name: /Treasury/ }).click();
	await expect(page.getByLabel("LP units held")).toHaveValue("100");
	await page.getByLabel("Data source").selectOption("live");
	await expect(page.getByLabel("LP units held")).toHaveValue("");
	await expect(page.getByLabel("Cash floor (USDC)")).toHaveValue("");
	await page.getByLabel("Solana Wallet").fill("first-wallet");
	await page.getByRole("button", {name:"Read holdings"}).click();
	await page.getByRole("button", {name:"Use wallet balances"}).click();
	await expect(page.getByLabel("Token holdings")).toHaveValue("1.230000");
	await expect(page.getByLabel("LP units to redeem")).toHaveValue("0");
	await page.getByRole("button", {name:"Redeem full LP balance in preview"}).click();
	await expect(page.getByLabel("LP units to redeem")).toHaveValue("7.00");
	await page.getByLabel("Solana Wallet").fill("second-wallet");
	await expect(page.getByLabel("Token holdings")).toHaveValue("");
	await expect(page.getByLabel("LP units to redeem")).toHaveValue("");
	await expect(page.getByLabel("Starting USDC")).toHaveValue("0");
	await expect(page.getByRole("button", {name:"Use wallet balances"})).toHaveCount(0);
});
test("market discovery selects the identified pool", async ({ page }) => {
	await page.route("**/api/settings", route => route.fulfill({json:{pool:"",saving:false,marketsEnabled:true,livePreviewEnabled:true}}));
	await page.route("**/api/markets/trending", route => route.fulfill({json:[{address:"example-pool",name:"TOKEN / USDC",priceUsd:"2.10",change24h:"5",volume24hUsd:"1000",reserveUsd:"2000"}]}));
	await page.goto("/");
	await expect(page.getByText("TOKEN / USDC")).toBeVisible();
	await page.getByRole("button",{name:"Select",exact:true}).click();
	await expect(page.getByLabel("Solana Wallet")).toHaveValue("");
	await page.getByText("Choose a pool for the preview", { exact: true }).click();
	await expect(page.getByLabel("Solana liquidity pool")).toHaveValue("example-pool");
});
test("configured market data refreshes and labels the last check", async ({page}) => {
	await page.clock.install();
	let calls = 0;
	await page.route("**/api/settings", route => route.fulfill({json:{pool:"",saving:false,marketsEnabled:true}}));
	await page.route("**/api/markets/trending", route => {
		calls++;
		return route.fulfill({json:[{address:"example-pool",name:"TOKEN / USDC",priceUsd:String(calls),change24h:"0",volume24hUsd:"100",reserveUsd:"200"}]});
	});
	await page.goto("/");
	await expect(page.getByText("Last checked", {exact:false})).toBeVisible();
	await expect.poll(() => calls).toBe(1);
	await page.clock.fastForward(60000);
	await expect.poll(() => calls).toBe(2);
});
test("paper quote review clears when amount changes", async ({page})=>{
	await page.route("**/api/quotes/paper", route=>route.fulfill({json:{outAmount:"200000000",minimumOutput:"199000000",slippageBps:50,priceImpact:null,router:"metis",networkFeeLamports:null,priorityFeeLamports:null,fetchedAt:new Date().toISOString(),providerExpiry:null}}));
	await page.goto("/trade");
	await page.getByRole("button",{name:"Review paper quote"}).click();
	await expect(page.getByText("0.20 SOL",{exact:true})).toBeVisible();
	await page.getByLabel(/You pay/).fill("20");
	await expect(page.getByText("0.20 SOL",{exact:true})).toHaveCount(0);
	await page.getByRole("button",{name:"Flip token pair"}).click();
	await expect(page.getByRole("heading", {name:"SOL / USDC"})).toBeVisible();
	await expect(page.getByText("Paper trading",{exact:true})).toBeVisible();
});
