import { NextRequest, NextResponse } from "next/server";
import { isBostaWebhookAuthorized, processBostaWebhook } from "@/lib/services/bosta";

export async function POST(req: NextRequest) {
  const secret =
    req.nextUrl.searchParams.get("secret") || req.headers.get("authorization") || "";

  if (!(await isBostaWebhookAuthorized(secret))) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const payload = await req.text();
  await processBostaWebhook(payload);

  // Always return 200 so Bosta doesn't retry unknown orders infinitely
  return NextResponse.json({ ok: true });
}
