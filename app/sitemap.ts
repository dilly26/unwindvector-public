import type { MetadataRoute } from "next";
import { siteOrigin } from "../lib/site-origin";
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
	const origin = siteOrigin();
	return origin ? [{ url: origin + "/" }, { url: origin + "/coins" }] : [];
}
