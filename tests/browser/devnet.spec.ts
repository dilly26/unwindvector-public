import { test, expect } from "@playwright/test";
import { solMint, usdcMint } from "../../lib/trade-data";

test("live Devnet account, token programs and activity", async ({page}) => {
	test.skip(process.env.UV_VERIFY_TRADE_LIVE !== "1", "Live provider check");
	test.setTimeout(60000);
	await page.goto("/trade");
	await page.getByLabel("Solana network").selectOption("devnet");
	await page.getByLabel(/view a public Devnet account/).fill(solMint);
	const summary = page.waitForResponse(r => r.url().endsWith("/api/wallets/trading-summary"));
	await page.getByRole("button", { name: "View account" }).click();
	const result = await (await summary).json();
	expect(result.tokensPartial).toBe(false);
	expect(Array.isArray(result.tokens)).toBe(true);
	await expect(page.getByText(/Devnet balance.*SOL/)).toBeVisible();
	await page.getByRole("button", {name:"Watch wallet activity"}).click();
	await expect(page.getByRole("table",{name:"Recent wallet transactions"}).getByRole("link").first())
		.toHaveAttribute("href", /cluster=devnet$/, { timeout: 20000 });
});

for (const live of [false, true]) {
	test((live ? "live" : "fixture") + " Devnet paper quote, record and reset", async ({page}) => {
		test.skip(live && process.env.UV_VERIFY_TRADE_LIVE !== "1", "Live provider check");
		test.setTimeout(60000);
		const posts: string[] = [];
		page.on("request", request => {
			if (request.method() === "POST") posts.push(new URL(request.url()).pathname);
		});
		if (!live) {
			await page.route("**/api/devnet/pairs", route => route.fulfill({json: [{
				input:{mint:solMint, symbol:"A", decimals:9}, output:{mint:usdcMint,symbol:"B",decimals:6},
			}]}));
			await page.route("**/api/devnet/quote", route => {
				expect(route.request().postDataJSON()).toEqual({inputMint:solMint,outputMint:usdcMint,atomicAmount:"1000000"});
				return route.fulfill({json:{output:"2000000", minimum:"1990000"}});
			});
		}
		await page.goto("/trade");
		await page.getByLabel("Solana network").selectOption("devnet");
		const click = (name: string) => page.getByRole("button",{name,exact:true}).click({timeout:15000});
		await click("Load Devnet pairs");
		await click("Review Devnet quote");
		await click("Record paper trade");
		await expect(page.getByRole("heading",{name:"Recent paper trades"})).toBeVisible();
		expect(posts).toEqual(["/api/devnet/quote"]);
		await click("Reset paper trades");
		await expect(page.getByRole("heading",{name:"Recent paper trades"})).toHaveCount(0);
		await click("Reverse pair");
		await page.getByLabel(/Test amount/).fill("0");
		await click("Review Devnet quote");
		await expect(page.getByText(/Enter an amount greater/)).toBeVisible();
	});
}

test("unknown wallet networks never default to Mainnet", async ({request}) => {
	for (const path of ["activity","trading-summary"]) {
		const result = await request.post("/api/wallets/" + path, {
			headers:{origin:"http://localhost:3100","x-uv-request":"1"},data:{network:"unknown",owner:solMint},
		});
		expect(result.status()).toBe(400);
	}
});
