import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export function sealReceipt(receipt: Record<string, unknown>) {
	const payload = JSON.stringify(receipt, (_, value) =>
		typeof value === "bigint" ? String(value) : value,
	);
	const fingerprint = createHash("sha256").update(payload).digest("hex");
	const secret = process.env.RECEIPT_SIGNING_KEY;
	const proof =
		process.env.ENABLE_PRIVATE_SAVES === "true" &&
		secret &&
		/^[a-f0-9]{64}$/i.test(secret)
			? createHmac("sha256", Buffer.from(secret, "hex"))
					.update(payload)
					.digest("hex")
			: null;
	return { fingerprint, ...(proof ? { proof } : {}) };
}

export function validReceiptProof(value: unknown): boolean {
	if (!value || typeof value !== "object" || Array.isArray(value)) return false;
	const { fingerprint, proof, ...receipt } = value as Record<string, unknown>;
	if (typeof proof !== "string" || !/^[a-f0-9]{64}$/.test(proof)) return false;
	const expected = sealReceipt(receipt);
	return (
		expected.fingerprint === fingerprint &&
		typeof expected.proof === "string" &&
		timingSafeEqual(
			Buffer.from(proof, "hex"),
			Buffer.from(expected.proof, "hex"),
		)
	);
}
