export async function api(
	path: string,
	body?: unknown,
	method = body ? "POST" : "GET",
) {
	const res = await fetch("/api/" + path, {
		method,
		cache: "no-store",
		headers: { "content-type": "application/json", "x-uv-request": "1" },
		body: body ? JSON.stringify(body) : undefined,
	});
	const v = await res.json();
	if (!res.ok) throw Error(v.error || "Request failed");
	return v;
}
