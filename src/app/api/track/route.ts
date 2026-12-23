import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { trackVisitorAndPageView } from "@/lib/services/analytics-users";
import { PageViewType } from "@/types";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const cookieStore = await cookies();
  let visitorId = cookieStore.get("visitor_id")?.value;
  if (!visitorId) {
    visitorId = crypto.randomUUID();
    cookieStore.set("visitor_id", visitorId, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }

  const pageType = Number(body.pageType || PageViewType.Home) as PageViewType;
  const productId = body.productId ? Number(body.productId) : null;

  await trackVisitorAndPageView({
    visitorId,
    pageType,
    productId,
    referrer: body.referrer || req.headers.get("referer"),
    ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
    userAgent: req.headers.get("user-agent"),
  });

  return NextResponse.json({ ok: true });
}
