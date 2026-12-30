import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || "eaglesteam-agha-clothes-super-secret-jwt-key-2026";
  return new TextEncoder().encode(secret);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Google Search Console HTML file verification (/google[code].html)
  if (/^\/google[a-zA-Z0-9_-]+\.html$/.test(pathname)) {
    const code = pathname.slice("/google".length, -".html".length);
    const url = req.nextUrl.clone();
    url.pathname = `/api/seo/google-verify`;
    url.searchParams.set("code", code);
    return NextResponse.rewrite(url);
  }

  // Protect /admin & /Admin routes
  if (pathname.toLowerCase().startsWith("/admin")) {
    const token = req.cookies.get("agha_session")?.value;
    if (!token) {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("returnUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }

    try {
      const { payload } = await jwtVerify(token, getJwtSecret());
      const roles = Array.isArray(payload.roles) ? payload.roles.map((r) => String(r).toLowerCase()) : [];
      if (!roles.includes("admin")) {
        const homeUrl = req.nextUrl.clone();
        homeUrl.pathname = "/";
        return NextResponse.redirect(homeUrl);
      }
    } catch {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("returnUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  const res = NextResponse.next();

  // Ensure visitor_id & GuestId cookies exist
  if (!req.cookies.get("visitor_id")?.value) {
    res.cookies.set("visitor_id", crypto.randomUUID(), {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      httpOnly: false,
      sameSite: "lax",
    });
  }
  if (!req.cookies.get("GuestId")?.value) {
    res.cookies.set("GuestId", crypto.randomUUID(), {
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
      httpOnly: true,
      sameSite: "lax",
    });
  }

  return res;
}

export const config = {
  matcher: ["/((?!api/media|_next/static|_next/image|assets|css|js|lib|uploads|portfolio|categories|favicon).*)"],
};
