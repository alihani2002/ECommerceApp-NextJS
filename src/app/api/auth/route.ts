import { NextRequest, NextResponse } from "next/server";
import { authenticateUser, registerUser, setSessionCookie, clearSessionCookie, getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  return NextResponse.json({ user: session });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "login");

  if (action === "logout") {
    await clearSessionCookie();
    return NextResponse.json({ success: true });
  }

  if (action === "register") {
    const email = String(body.email || "").trim();
    const password = String(body.password || "");
    if (!email || !password || password.length < 6) {
      return NextResponse.json(
        { success: false, message: "Valid email and password (min 6 characters) are required." },
        { status: 400 }
      );
    }

    const res = await registerUser({
      email,
      password,
      firstName: body.firstName,
      lastName: body.lastName,
      phoneNumber: body.phoneNumber,
    });
    if (!res.ok || !res.user) {
      return NextResponse.json({ success: false, message: res.error || "Registration failed." }, { status: 400 });
    }

    await setSessionCookie({
      userId: res.user.Id,
      email: res.user.Email,
      userName: res.user.UserName,
      roles: res.user.Roles,
    });
    return NextResponse.json({ success: true, user: res.user });
  }

  // Default: login
  const email = String(body.email || "").trim();
  const password = String(body.password || "");
  if (!email || !password) {
    return NextResponse.json({ success: false, message: "Email and password are required." }, { status: 400 });
  }

  const user = await authenticateUser(email, password);
  if (!user) {
    return NextResponse.json({ success: false, message: "Invalid email or password." }, { status: 401 });
  }

  await setSessionCookie({
    userId: user.Id,
    email: user.Email,
    userName: user.UserName,
    roles: user.Roles,
  });

  return NextResponse.json({ success: true, user });
}
