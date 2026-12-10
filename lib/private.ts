import {
	createHash,
	randomBytes,
	randomUUID,
	createCipheriv,
	createDecipheriv,
} from "node:crypto";
import bs58 from "bs58";
import { ed25519 } from "@noble/curves/ed25519.js";
import {
	KMSClient,
	GenerateDataKeyCommand,
	DecryptCommand,
} from "@aws-sdk/client-kms";
import { fromWebToken } from "@aws-sdk/credential-providers";
import { getVercelOidcToken } from "@vercel/oidc";
import { address, budget, database } from "./providers.ts";
import { validReceiptProof } from "./receipt.ts";
export const hash = (v: string) => createHash("sha256").update(v).digest("hex");
const cookie = (
	name: "__Host-uv" | "__Host-uv-challenge",
	v: string,
	age: number,
) =>
	name +
	"=" +
	v +
	"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=" +
	age;
function sessionHeaders(session: string, age: number) {
	const headers = new Headers();
	headers.append("Set-Cookie", cookie("__Host-uv", session, age));
	headers.append("Set-Cookie", cookie("__Host-uv-challenge", "", 0));
	return headers;
}
export function message(
	owner: string,
	nonce: string,
	issued: string,
	expires: string,
) {
	const origin = new URL(process.env.APP_ORIGIN!);
	return (
		origin.host +
		" wants you to sign in with your Solana account:\n" +
		owner +
		"\n\nSave private UnwindVector previews.\n\nURI: " +
		origin.origin +
		"\nVersion: 1\nChain ID: mainnet\nNonce: " +
		nonce +
		"\nIssued At: " +
		issued +
		"\nExpiration Time: " +
		expires
	);
}
const kms = () =>
	new KMSClient({
		region: process.env.AWS_REGION,
		credentials: async () =>
			fromWebToken({
				roleArn: process.env.AWS_ROLE_ARN!,
				webIdentityToken: await getVercelOidcToken(),
			})(),
	});

function walletPublicKey(owner: string) {
	const bytes = bs58.decode(owner);
	try {
		const point = ed25519.Point.fromBytes(bytes, false);
		if (!point.isSmallOrder() && point.isTorsionFree()) return bytes;
	} catch {
		// A syntactically valid Solana address need not be a wallet signing key.
	}
	throw Error("Wallet address is not a supported signing key");
}

export async function privateApi(
	path: string,
	req: Request,
	b: any,
	services = { database, kms },
): Promise<Response> {
	if (process.env.ENABLE_PRIVATE_SAVES !== "true")
		return Response.json(
			{ error: "Private saving is disabled on this deployment." },
			{ status: 503 },
		);
	const sql = services.database(),
		token =
			req.headers
				.get("cookie")
				?.match(/(?:^|;\s*)__Host-uv=([a-f0-9]{64})(?:;|$)/)?.[1] ?? "";
	if (path === "auth/challenge" && req.method === "POST") {
		const owner = address(b.owner),
			nonce = randomBytes(20).toString("hex"),
			binding = randomBytes(32).toString("hex"),
			issued = new Date(),
			expires = new Date(+issued + 300000);
		await budget("auth", sql);
		walletPublicKey(owner);
		const msg = message(
			owner,
			nonce,
			issued.toISOString(),
			expires.toISOString(),
		);
		await sql.begin(async (tx) => {
			await tx`delete from challenges where expires <= now()`;
			await tx`delete from sessions where expires <= now()`;
			await tx`insert into challenges(nonce,owner,msg,expires) values(${hash(nonce + binding)},${owner},${msg},${expires})`;
		});
		return Response.json(
			{ nonce, message: msg },
			{
				headers: { "Set-Cookie": cookie("__Host-uv-challenge", binding, 300) },
			},
		);
	}
	if (path === "auth/verify" && req.method === "POST") {
		const owner = address(b.owner),
			session = randomBytes(32).toString("hex");
		if (
			typeof b.nonce !== "string" ||
			!/^[a-f0-9]{40}$/.test(b.nonce) ||
			typeof b.signature !== "string" ||
			!/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(b.signature)
		)
			throw Error("Signature or challenge invalid");
		const signature = bs58.decodeUnsafe(b.signature);
		const binding = req.headers
			.get("cookie")
			?.match(/(?:^|;\s*)__Host-uv-challenge=([a-f0-9]{64})(?:;|$)/)?.[1];
		if (signature?.length !== 64 || !binding)
			throw Error("Signature or challenge invalid");
		const challengeId = hash(b.nonce + binding);
		await budget("auth", sql);
		const key = walletPublicKey(owner);
		const [challenge] =
			await sql`select msg from challenges where owner=${owner} and nonce=${challengeId} and expires>now()`;
		if (
			!challenge ||
			!ed25519.verify(signature, Buffer.from(challenge.msg), key, {
				zip215: false,
			})
		)
			throw Error("Signature or challenge invalid");
		await sql.begin(async (tx) => {
			const [row] =
				await tx`delete from challenges where owner=${owner} and nonce=${challengeId} and expires>now() returning nonce`;
			if (!row) throw Error("Signature or challenge invalid");
			await tx`delete from sessions where id=${hash(token)}`;
			await tx`insert into sessions(id,owner,expires) values(${hash(session)},${owner},now()+interval '8 hours')`;
		});
		return Response.json(
			{ owner },
			{ headers: sessionHeaders(session, 28800) },
		);
	}
	if (path === "auth/logout" && req.method === "POST") {
		await sql`delete from sessions where id=${hash(token)}`;
		return Response.json({ ok: true }, { headers: sessionHeaders("", 0) });
	}
	const [user] =
		await sql`select owner from sessions where id=${hash(token)} and expires>now()`;
	if (!user)
		return Response.json(
			{ error: "Sign in to access saved runs" },
			{ status: 401 },
		);
	const owner = String(user.owner);
	if (path === "runs" && req.method === "GET")
		return Response.json(
			await sql`select id,created from runs where owner=${owner} order by created desc limit 100`,
		);
	if (path === "runs" && req.method === "POST") {
		if (
			typeof b.requestKey !== "string" ||
			!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(b.requestKey) ||
			!["cpmm-1", "cpmm-2"].includes(b.receipt?.version) ||
			!validReceiptProof(b.receipt)
		)
			throw Error("Invalid saved receipt. Run a new preview before saving.");
		const [existing] =
			await sql`select id from runs where owner=${owner} and request_key=${b.requestKey}`;
		if (existing) return Response.json(existing);
		await budget("storage", sql);
		const id = randomUUID(),
			context = { owner: hash(owner), id, version: "1" },
			iv = randomBytes(12);
		const key = await services.kms().send(
			new GenerateDataKeyCommand({
				KeyId: process.env.KMS_KEY_ID,
				KeySpec: "AES_256",
				EncryptionContext: context,
			}),
		);
		try {
			const cipher = createCipheriv("aes-256-gcm", key.Plaintext!, iv);
			cipher.setAAD(Buffer.from(JSON.stringify(context)));
			const data = Buffer.concat([
				cipher.update(JSON.stringify(b.receipt)),
				cipher.final(),
			]);
			const [row] =
				await sql`insert into runs(id,owner,request_key,wrapped,iv,tag,data) values(${id},${owner},${b.requestKey},${Buffer.from(key.CiphertextBlob!)},${iv},${cipher.getAuthTag()},${data}) on conflict(owner,request_key) do update set request_key=excluded.request_key returning id`;
			return Response.json(row);
		} finally {
			key.Plaintext?.fill(0);
		}
	}
	const id = path.split("/")[1];
	if (!id || !/^runs\/[a-f0-9-]{36}$/.test(path))
		throw Error("Unknown saved run");
	if (req.method === "DELETE") {
		await sql`delete from runs where owner=${owner} and id=${id}`;
		return Response.json({ ok: true });
	}
	if (req.method !== "GET") return new Response(null, { status: 405 });
	const [r] = await sql`select * from runs where owner=${owner} and id=${id}`;
	if (!r) return new Response(null, { status: 404 });
	await budget("storage", sql);
	const context = { owner: hash(owner), id, version: "1" };
	const key = await services.kms().send(
		new DecryptCommand({
			KeyId: process.env.KMS_KEY_ID,
			CiphertextBlob: r.wrapped,
			EncryptionContext: context,
		}),
	);
	try {
		const dec = createDecipheriv("aes-256-gcm", key.Plaintext!, r.iv);
		dec.setAAD(Buffer.from(JSON.stringify(context)));
		dec.setAuthTag(r.tag);
		return Response.json(
			JSON.parse(Buffer.concat([dec.update(r.data), dec.final()]).toString()),
		);
	} finally {
		key.Plaintext?.fill(0);
	}
}
