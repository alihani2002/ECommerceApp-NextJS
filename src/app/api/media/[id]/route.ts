import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) return new NextResponse("Not Found", { status: 404 });

  const res = await query<{ ContentType: string; Data: Buffer }>(
    `SELECT "ContentType", "Data" FROM "UploadedMedia" WHERE "Id" = $1 LIMIT 1`,
    [id]
  );

  const row = res.rows[0];
  if (!row || !row.Data) {
    return new NextResponse("Not Found", { status: 404 });
  }

  return new NextResponse(new Uint8Array(row.Data), {
    status: 200,
    headers: {
      "Content-Type": row.ContentType || "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
