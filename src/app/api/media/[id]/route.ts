import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { query } from "@/lib/db";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) return new NextResponse("Not Found", { status: 404 });

  // Edge cache on Cloudflare (no-op elsewhere): skips the database on repeat hits.
  const edgeCache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const hit = await edgeCache?.match(req.url);
  if (hit) return new NextResponse(hit.body, hit);

  const res = await query<{ ContentType: string; Data: Buffer }>(
    `SELECT "ContentType", "Data" FROM "UploadedMedia" WHERE "Id" = $1 LIMIT 1`,
    [id]
  );

  const row = res.rows[0];
  if (!row || !row.Data) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const response = new NextResponse(new Uint8Array(row.Data), {
    status: 200,
    headers: {
      "Content-Type": row.ContentType || "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
  if (edgeCache) getCloudflareContext().ctx.waitUntil(edgeCache.put(req.url, response.clone()));
  return response;
}
