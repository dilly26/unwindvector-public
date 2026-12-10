import { CoinFeedError, coinExplorerData } from "../../../../lib/coin-explorer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
	const headers = new Headers({ "cache-control": "no-store" });
	try {
		return Response.json(await coinExplorerData((await params).path, new URL(request.url).searchParams), { headers });
	} catch (error) {
		if (error instanceof CoinFeedError) {
			if (error.retryAfter) headers.set("retry-after", String(error.retryAfter));
			return Response.json({ error: error.message }, { status: error.status, headers });
		}
		return Response.json({ error: "Coin data is temporarily unavailable." }, { status: 503, headers });
	}
}
