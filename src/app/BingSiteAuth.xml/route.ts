import { NextResponse } from "next/server";
import { getSiteSettings } from "@/lib/services/settings";

export async function GET() {
  const settings = await getSiteSettings();
  const code = settings.BingVerificationCode?.trim() || "";
  const xml = `<?xml version="1.0"?>\n<users>\n\t<user>${code}</user>\n</users>`;
  return new NextResponse(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
