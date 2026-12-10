export function siteOrigin(): string | null {
	const value = process.env.PUBLIC_SITE_ORIGIN;
	if (!value) return null;
	try {
		const url = new URL(value);
		if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
		return url.origin;
	} catch {
		return null;
	}
}
