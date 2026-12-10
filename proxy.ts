import { randomBytes } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
	const nonce = randomBytes(18).toString("base64");
	const dev = process.env.NODE_ENV === "development";
	const policy = [
		"default-src 'self'",
		`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
		"style-src 'self' 'unsafe-inline'",
		"img-src 'self' data: blob: https://coin-images.coingecko.com https://assets.coingecko.com",
		`connect-src 'self'${dev ? " ws:" : ""}`,
		"object-src 'none'",
		"frame-ancestors 'none'",
		"base-uri 'none'",
		"form-action 'self'",
	].join("; ");
	const headers = new Headers(request.headers);
	headers.set("Content-Security-Policy", policy);
	const response = NextResponse.next({ request: { headers } });
	response.headers.set("Content-Security-Policy", policy);
	return response;
}

export const config = {
	matcher: ["/((?!api/|_next/|favicon.ico|icon.png|touch.png|coins.webp|robots.txt|sitemap.xml).*)"],
};
