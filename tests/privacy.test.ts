import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
	generateKeyPairSync,
	randomBytes,
	randomUUID,
	sign,
} from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import bs58 from "bs58";
import { privateApi } from "../lib/private.ts";
import { sealReceipt } from "../lib/receipt.ts";
test("single-use wallet login, owner isolation, encrypted restore, tamper rejection and revocation", async () => {
	process.env.ENABLE_PRIVATE_SAVES = "true";
	process.env.APP_ORIGIN = "https://example.test";
	process.env.RECEIPT_SIGNING_KEY = randomBytes(32).toString("hex");
	const db = new PGlite();
	try {
		await db.exec(
			await readFile(new URL("../scripts/schema.sql", import.meta.url), "utf8"),
		);
		const tag =
			(client: any) =>
			async (parts: TemplateStringsArray, ...values: any[]) =>
				(
					await client.query(
						parts.reduce((s, p, i) => s + (i ? "$" + i : "") + p, ""),
						values,
					)
				).rows;
		const sql = Object.assign(tag(db), {
			begin: (fn: any) => db.transaction((tx) => fn(tag(tx))),
		});
		const keys = new Map<string, Buffer>();
		const kms = {
			send: async (c: any) => {
				const k = JSON.stringify(c.input.EncryptionContext);
				if (c.constructor.name === "GenerateDataKeyCommand")
					keys.set(k, randomBytes(32));
				return {
					Plaintext: Buffer.from(keys.get(k)!),
					CiphertextBlob: Buffer.from(k),
				};
			},
		};
		const services = { database: () => sql, kms: () => kms } as any;
		const call = (path: string, b: any, token = "", method = "POST") =>
			privateApi(
				path,
				new Request("https://example.test/api/" + path, {
					method,
					headers: { cookie: token },
				}),
				b,
				services,
			);
		async function login() {
			const pair = generateKeyPairSync("ed25519"),
				owner = bs58.encode(
					pair.publicKey.export({ format: "der", type: "spki" }).subarray(-32),
				);
			const challenge = await call("auth/challenge", { owner });
			const c = await challenge.json();
			const binding = challenge.headers.getSetCookie()[0].split(";")[0];
			assert.match(
				challenge.headers.getSetCookie()[0],
				/Secure; HttpOnly; SameSite=Strict; Max-Age=300/,
			);
			assert.match(c.message, /example\.test wants you/);
			const data = {
				owner,
				nonce: c.nonce,
				signature: bs58.encode(
					sign(null, Buffer.from(c.message), pair.privateKey),
				),
			};
			await assert.rejects(
				() =>
					call(
						"auth/verify",
						{
							...data,
							signature: bs58.encode(Buffer.alloc(64)),
						},
						binding,
					),
				/invalid/,
			);
			await assert.rejects(() => call("auth/verify", data), /invalid/);
			const attempts = await Promise.allSettled([
				call("auth/verify", data, binding),
				call("auth/verify", data, binding),
			]);
			const accepted = attempts.filter(
				(result) => result.status === "fulfilled",
			);
			assert.equal(accepted.length, 1);
			const r = accepted[0].value;
			assert.match(r.headers.get("set-cookie")!, /Secure; HttpOnly/);
			await assert.rejects(() => call("auth/verify", data, binding), /invalid/);
			return r.headers.getSetCookie()[0].split(";")[0];
		}
		await assert.rejects(
			() => call("auth/challenge", { owner: bs58.encode(Buffer.alloc(32)) }),
			/supported signing key/,
		);
		const a = await login(),
			b = await login(),
			preview = { version: "cpmm-2", label: "Treasury preview" },
			receipt = { ...preview, ...sealReceipt(preview) },
			payload = { requestKey: randomUUID(), receipt };
		assert.equal((await call("runs", payload)).status, 401);
		await assert.rejects(
			() =>
				call(
					"runs",
					{ ...payload, receipt: { ...receipt, label: "Modified" } },
					a,
				),
			/Invalid saved receipt/,
		);
		const { id } = await (await call("runs", payload, a)).json();
		assert.deepEqual(await (await call("runs", payload, a)).json(), { id });
		assert.deepEqual(
			await (await call("runs/" + id, null, a, "GET")).json(),
			receipt,
		);
		assert.equal((await call("runs/" + id, null, b, "GET")).status, 404);
		await call("runs/" + id, null, b, "DELETE");
		const backup = await db.query<{ data: Uint8Array }>(
			"select data from runs",
		);
		const original = backup.rows[0].data;
		assert.ok(!Buffer.from(original).includes("Treasury"));
		await db.query("update runs set data=$1", [Buffer.alloc(10)]);
		await assert.rejects(() => call("runs/" + id, null, a, "GET"));
		await db.query("update runs set data=$1", [original]);
		assert.deepEqual(
			await (await call("runs/" + id, null, a, "GET")).json(),
			receipt,
		);
		await call("runs/" + id, null, a, "DELETE");
		assert.equal((await call("runs/" + id, null, a, "GET")).status, 404);
		await call("auth/logout", {}, a);
		assert.equal((await call("runs", null, a, "GET")).status, 401);
		await db.query("update sessions set expires = now() - interval '1 second'");
		assert.equal((await call("runs", null, b, "GET")).status, 401);
		await db.query(
			"update quotas set calls = 1000 where bucket like 'auth:%:day'",
		);
		const pair = generateKeyPairSync("ed25519");
		const owner = bs58.encode(
			pair.publicKey.export({ format: "der", type: "spki" }).subarray(-32),
		);
		await assert.rejects(
			() => call("auth/challenge", { owner }),
			/Service request budget reached/,
		);
	} finally {
		await db.close();
	}
});
