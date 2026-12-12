import { networkInterfaces } from "node:os";

export default {
	allowedDevOrigins: process.env.NODE_ENV !== "development" ? [] : Object.values(networkInterfaces()).flatMap(entries =>
		(entries ?? []).filter(entry => entry.family === "IPv4" &&
			/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(entry.address)).map(entry => entry.address)),
	distDir: process.env.NEXT_BUILD_DIR || ".next",
	poweredByHeader: false,
	output: "standalone",
	async headers() {
		return [
			{
				source: "/:path*",
				headers: [
					{ key: "X-Content-Type-Options", value: "nosniff" },
					{ key: "Referrer-Policy", value: "no-referrer" },
					{ key: "X-Frame-Options", value: "DENY" },
					{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
				],
			},
		];
	},
};
