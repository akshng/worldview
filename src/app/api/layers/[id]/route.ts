import { getLayerBody, LayerError } from "@/layers/registry";
import { handler, json } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/**
 * GET /api/layers/:id — cached snapshot of a live layer (aviation, maritime, weather-radar, cameras …).
 * The body is serialised once per snapshot; clients that send the ETag get a 304.
 * Next.js compresses it: setting Content-Encoding here would gzip it twice and browsers could not read it.
 */
export const GET = handler(async (req: Request, ctx: RouteContext<"/api/layers/[id]">) => {
  const { id } = await ctx.params;
  try {
    const body = await getLayerBody(id);
    const headers: Record<string, string> = { "Content-Type": "application/json", "Cache-Control": "no-cache", ETag: body.etag };
    if (req.headers.get("if-none-match") === body.etag) return new Response(null, { status: 304, headers });
    return new Response(new Uint8Array(body.json), { status: 200, headers });
  } catch (err) {
    if (err instanceof LayerError) return json({ error: err.message }, { status: err.status });
    throw err;
  }
});
