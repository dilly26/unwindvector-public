import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { ed25519 } from "@noble/curves/ed25519.js";
import bs58 from "bs58";
import { address } from "./providers.ts";
import { getOrder, isRecord, jupiter } from "./quote.ts";
import type { SwapOrder, SwapResult, TradeToken } from "./trade-data.ts";

const maxTransactionBytes = 1232;
const orderId = /^[A-Za-z0-9_-]{1,128}$/;
const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const swapKey = () => process.env.SWAP_SIGNING_KEY ?? "";
export const liveSwaps = () => process.env.ENABLE_LIVE_SWAPS === "true" && /^[a-f0-9]{64}$/i.test(swapKey());

function requireLiveSwaps() {
	if (!liveSwaps()) throw Error("Live swaps are unavailable on this server.");
	return Buffer.from(swapKey(), "hex");
}

function walletTransaction(value: unknown, owner: string) {
	const invalid = () => Error("The swap transaction could not be verified.");
	if (typeof value !== "string" || value.length > 1644) throw invalid();
	const bytes = Buffer.from(value, "base64");
	if (!bytes.length || bytes.length > maxTransactionBytes || bytes.toString("base64") !== value) throw invalid();
	const count = bytes[0];
	const message = bytes.subarray(1 + count * 64);
	if (!count || message.length < 37 || (message[0] > 127 && message[0] !== 128)) throw invalid();
	const header = message[0] === 128 ? 1 : 0;
	const accountCount = message[header + 3];
	const accountsStart = header + 4;
	if (message[header] !== count || accountCount < count || accountCount > 127 ||
		accountsStart + accountCount * 32 + 33 > message.length) throw invalid();
	const key = Buffer.from(bs58.decode(owner));
	for (let n = 0; n < count; n++) {
		const pos = accountsStart + n * 32;
		if (message.subarray(pos, pos + 32).equals(key)) {
			return { message, key, signature: bytes.subarray(1 + n * 64, 1 + (n + 1) * 64), first: bytes.subarray(1, 65) };
		}
	}
	throw invalid();
}

const sign = (payload: string, key: Buffer) => createHmac("sha256", key).update("unwindvector-swap:v1:").update(payload).digest();
type OrderCommitment = { requestId: string; owner: string; expiresAt: number; messageHash: string };

function readCommitment(token: unknown, key: Buffer): OrderCommitment {
	const invalid = () => Error("The swap order could not be verified. Request a new order.");
	if (typeof token !== "string" || token.length > 1024) throw invalid();
	const [payload, tag, ...rest] = token.split(".");
	if (!payload || !tag || rest.length || !/^[a-f0-9]{64}$/.test(tag) ||
		!timingSafeEqual(Buffer.from(tag, "hex"), sign(payload, key))) throw invalid();
	const order: OrderCommitment = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
	if (order.expiresAt <= Date.now()) throw Error("The swap order has expired. Request a new order.");
	return order;
}

export async function prepareSwap(input: unknown, request = fetch, reserveQuota?: () => Promise<void>): Promise<SwapOrder> {
	const key = requireLiveSwaps();
	if (!isRecord(input)) throw Error("Enter an amount and select a token pair.");
	const owner = address(input.owner);
	const { quote, data } = await getOrder(input, request, reserveQuota, owner);
	if (typeof data.requestId !== "string" || !orderId.test(data.requestId) || !data.transaction)
		throw Error("Jupiter did not return a signable order. Check the amount and wallet funds.");
	const transaction = walletTransaction(data.transaction, owner);
	const now = Date.now();
	const expiresAt = Math.min(now + 45_000, quote.providerExpiry ? Date.parse(quote.providerExpiry) : Infinity);
	if (expiresAt <= now) throw Error("The swap order has expired. Request a new order.");
	const commitment: OrderCommitment = {
		requestId: data.requestId, owner, expiresAt, messageHash: digest(transaction.message),
	};
	const payload = Buffer.from(JSON.stringify(commitment)).toString("base64url");
	return { ...quote, expiresAt, transaction: data.transaction as string, token: payload + "." + sign(payload, key).toString("hex") };
}

const atomicOutput = (value: unknown) =>
	typeof value === "string" && /^\d{1,20}$/.test(value) ? value : null;

export async function executeSwap(input: unknown, request = fetch, reserveQuota?: () => Promise<void>): Promise<SwapResult> {
	const key = requireLiveSwaps();
	if (!isRecord(input)) throw Error("The swap order could not be verified. Request a new order.");
	const order = readCommitment(input.token, key);
	const transaction = walletTransaction(input.signedTransaction, order.owner);
	if (digest(transaction.message) !== order.messageHash ||
		!ed25519.verify(transaction.signature, transaction.message, transaction.key, { zip215: false }))
		throw Error("The swap signature or transaction could not be verified.");
	const localSignature = transaction.first.some(Boolean) ? bs58.encode(transaction.first) : null;
	const unknown: SwapResult = { status: "unknown", signature: localSignature, outputAmount: null };
	await reserveQuota?.();
	if (order.expiresAt <= Date.now()) throw Error("The swap order has expired. Request a new order.");
	let data: unknown;
	try {
		data = await jupiter("/swap/v2/execute", request, undefined, {
			requestId: order.requestId, signedTransaction: input.signedTransaction,
		});
	} catch {
		return unknown;
	}
	if (!isRecord(data)) return unknown;
	const signature = typeof data.signature === "string" && data.signature.length <= 88 &&
		bs58.decodeUnsafe(data.signature)?.length === 64 ? data.signature : null;
	if (signature && localSignature && signature !== localSignature) return unknown;
	const outputAmount = atomicOutput(data.outputAmountResult ?? data.totalOutputAmount);
	if (signature && data.status === "Success" && data.code === 0)
		return { status: "confirmed", signature, outputAmount };
	if (data.status === "Failed" && typeof data.code === "number" && signature && data.code < 0 &&
		data.code !== -1000 && data.code !== -1001 && data.code !== -2001)
		return { status: "failed", signature, outputAmount: null };
	return { ...unknown, signature: signature ?? localSignature };
}

const tokenCache = new Map<string, { expires: number; tokens: TradeToken[] }>();
const tokenRequests = new Map<string, Promise<TradeToken[]>>();
export async function tradeTokens(raw: string, reserveQuota: () => Promise<void>, request = fetch) {
	const query = raw.trim().replace(/\s+/g, " ");
	if (query && (query.length < 2 || query.length > 80 || /[,\u0000-\u001f]/.test(query)))
		throw Error("Enter 2 to 80 characters or a single Solana mint.");
	const cached = tokenCache.get(query);
	if (cached && cached.expires > Date.now()) return cached.tokens;
	const existing = tokenRequests.get(query);
	if (existing) return existing;
	if (tokenRequests.size >= 5) throw Error("Jupiter request limit reached. Try again shortly.");
	const pending = (async () => {
		const path = query ? "/tokens/v2/search?" + new URLSearchParams({ query }) : "/tokens/v2/toptraded/24h?limit=18";
		const data = await jupiter(path, request, reserveQuota);
		if (!Array.isArray(data)) throw Error("Jupiter returned invalid token data.");
		const tokens = data.slice(0, 20).flatMap((row): TradeToken[] => {
			if (!isRecord(row) || typeof row.name !== "string" || typeof row.symbol !== "string" ||
				typeof row.decimals !== "number" || !Number.isInteger(row.decimals) || row.decimals < 0 || row.decimals > 18) return [];
			try {
				return [{ mint: address(row.id), symbol: row.symbol.slice(0, 18), name: row.name.slice(0, 80), decimals: row.decimals, verified: row.isVerified === true }];
			} catch {
				return [];
			}
		});
		tokenCache.delete(query);
		if (tokenCache.size >= 96) tokenCache.delete(tokenCache.keys().next().value!);
		tokenCache.set(query, { expires: Date.now() + 300_000, tokens });
		return tokens;
	})();
	tokenRequests.set(query, pending);
	try { return await pending; } finally { tokenRequests.delete(query); }
}
