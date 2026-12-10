import { expect, test } from "@playwright/test";
import { defaults } from "../../lib/engine";

test("a late private preview response cannot restore data after sign-out", async ({
	page,
}) => {
	await page.addInitScript(() => {
		const account = { address: "fixture-owner" };
		window.addEventListener("wallet-standard:app-ready", (event) => {
			(event as CustomEvent).detail.register({
				name: "Test wallet",
				accounts: [account],
				features: {
					"standard:connect": {
						connect: async () => ({ accounts: [account] }),
					},
					"solana:signMessage": {
						signMessage: async () => [{ signature: new Uint8Array(64) }],
					},
				},
			});
		});
	});
	await page.route("**/api/settings", (route) =>
		route.fulfill({ json: { saving: true, pool: "" } }),
	);
	await page.route("**/api/auth/challenge", (route) =>
		route.fulfill({ json: { nonce: "fixture", message: "Sign in" } }),
	);
	await page.route("**/api/auth/verify", (route) =>
		route.fulfill({ json: { owner: "fixture-owner" } }),
	);
	await page.route("**/api/auth/logout", (route) =>
		route.fulfill({ json: { ok: true } }),
	);
	await page.route("**/api/runs", (route) =>
		route.fulfill({ json: [{ id: "saved-preview", created: "fixture date" }] }),
	);
	const preview = await page.request.post("/api/rehearsals", {
		headers: { origin: "http://localhost:3100", "x-uv-request": "1" },
		data: { mode: "practice", role: "Treasury", policy: defaults },
	});
	expect(preview.ok()).toBeTruthy();
	const receipt = await preview.json();

	let deliverPreview!: () => void;
	const pending = new Promise<void>((resolve) => {
		deliverPreview = resolve;
	});
	await page.route("**/api/runs/saved-preview", async (route) => {
		await pending;
		await route.fulfill({ json: receipt });
	});

	await page.goto("/");
	await page.getByRole("button", { name: "Sign in with wallet" }).click();
	const opened = page.waitForRequest("**/api/runs/saved-preview");
	await page.getByRole("button", { name: "Open fixture date" }).click();
	await opened;
	await page.getByRole("button", { name: "Sign out", exact: true }).click();
	await expect(
		page.getByRole("button", { name: "Sign in with wallet" }),
	).toBeVisible();
	const delivered = page.waitForResponse("**/api/runs/saved-preview");
	deliverPreview();
	await delivered;
	await expect(
		page.getByRole("button", { name: "Open fixture date" }),
	).toHaveCount(0);
	await expect(
		page.getByRole("heading", { name: "Exit comparison" }),
	).toHaveCount(0);
});
