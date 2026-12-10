import { spawn } from "node:child_process";
import { cpSync } from "node:fs";
import { join } from "node:path";
const buildDir = process.env.NEXT_BUILD_DIR || ".next";
const port = "3100",
	url = "http://localhost:" + port;
const env = {
	...process.env,
	APP_ORIGIN: url,
	PORT: port,
	HOSTNAME: "127.0.0.1",
	DATA_MODE: "practice",
	ENABLE_PRIVATE_SAVES: "false",
	LIVE_POOL_ADDRESS: "",
	UV_TEST_SERVER: "external",
};
try {
	await fetch(url + "/api/health");
	throw Error("Port 3100 already in use");
} catch (e) {
	if (e.message === "Port 3100 already in use") throw e;
}
cpSync("public", join(buildDir, "standalone/public"), { recursive: true });
cpSync(join(buildDir, "static"), join(buildDir, "standalone", buildDir, "static"), { recursive: true });
const server = spawn(
	process.execPath,
	[join(buildDir, "standalone/server.js")],
	{ env, stdio: "inherit" },
);
try {
	let ready = false;
	for (let i = 0; i < 100; i++) {
		try {
			ready = (await fetch(url + "/api/health")).ok;
		} catch {}
		if (ready) break;
		if (server.exitCode !== null) break;
		await new Promise((r) => setTimeout(r, 200));
	}
	if (!ready) throw Error("Production test server failed to start");
	const tests = spawn(
		process.execPath,
		["node_modules/@playwright/test/cli.js", "test"],
		{ env, stdio: "inherit" },
	);
	process.exitCode = await new Promise((resolve) =>
		tests.once("exit", (code) => resolve(code ?? 1)),
	);
} finally {
	server.kill();
}
