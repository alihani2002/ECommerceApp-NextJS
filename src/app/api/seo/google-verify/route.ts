import { NextRequest, NextResponse } from "next/server";
import { getSiteSettings } from "@/lib/services/settings";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code")?.trim() || "";
  if (!code) return new NextResponse("Not Found", { status: 404 });

  const settings = await getSiteSettings();
  const allowedCode = settings.GoogleVerificationCode?.trim() || "";

  let isMatch = false;
  if (allowedCode) {
    const a = allowedCode.toLowerCase();
    const c = code.toLowerCase();
    if (c === a || a.includes(c) || c.includes(a)) isMatch = true;
  }

  const knownTokens = [
    "e23ef30ee55f65c3",
    "s0xl8jxznpyhepci6ovqwok1xw6toaisndjkd-2uogw",
    "2iyjzjyr5l4lir4lps6yivspc84vs6euzau_rzf-d2q",
  ];
  if (knownTokens.includes(code.toLowerCase())) {
    isMatch = true;
  }

  if (!isMatch) {
    return new NextResponse("Not Found", { status: 404 });
  }

  return new NextResponse(`google-site-verification: google${code}.html`, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
