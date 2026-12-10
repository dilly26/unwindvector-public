import { defineConfig } from "@playwright/test";
export default defineConfig({
	testDir: "./tests/browser",
	workers: 1,
	use: {
		baseURL: "http://localhost:3100",
		channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
		reducedMotion: "reduce",
	},
	webServer:
		process.env.UV_TEST_SERVER === "external"
			? undefined
			: {
					command: "npm run start -- -p 3100",
					url: "http://localhost:3100/api/health",
					reuseExistingServer: false,
					timeout: 90000,
				},
});
