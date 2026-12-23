import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { toggleUserEmailConfirmation, toggleUserSoftDelete } from "@/lib/services/analytics-users";

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const id = String(body.id || "");
    const action = String(body.action || "");
    if (!id) return NextResponse.json({ success: false, message: "Invalid user ID" }, { status: 400 });

    if (action === "toggleConfirm") {
      await toggleUserEmailConfirmation(id);
      return NextResponse.json({ success: true });
    }

    if (action === "toggleDelete") {
      await toggleUserSoftDelete(id);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, message: "Unknown action" }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}
