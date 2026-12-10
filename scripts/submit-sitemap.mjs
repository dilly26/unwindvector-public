const origin = process.env.PUBLIC_SITE_ORIGIN;
const property = process.env.SEARCH_CONSOLE_PROPERTY;
const token = process.env.GOOGLE_ACCESS_TOKEN;
if (!origin || !property || !token) throw Error("PUBLIC_SITE_ORIGIN, SEARCH_CONSOLE_PROPERTY and GOOGLE_ACCESS_TOKEN are required");
const url = new URL(origin);
if (url.protocol !== "https:" || url.origin !== origin || url.username || url.password) throw Error("PUBLIC_SITE_ORIGIN must be an HTTPS origin");
if (property !== origin + "/" && property !== "sc-domain:" + url.hostname) throw Error("Search Console property must match the site origin");
const sitemap = origin + "/sitemap.xml";
const probe = await fetch(sitemap, {redirect:"error", signal:AbortSignal.timeout(10000)});
if (!probe.ok || !(await probe.text()).includes(origin + "/")) throw Error("Published sitemap is unavailable or does not match the configured origin");
const response = await fetch("https://www.googleapis.com/webmasters/v3/sites/" + encodeURIComponent(property) + "/sitemaps/" + encodeURIComponent(sitemap), {
	method:"PUT", headers:{authorization:"Bearer " + token}, redirect:"error", signal:AbortSignal.timeout(10000)
});
if (!response.ok) throw Error("Search Console sitemap submission failed with HTTP " + response.status);
console.log("Sitemap submitted for " + property);
