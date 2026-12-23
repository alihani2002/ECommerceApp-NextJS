import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createCoupon, updateCoupon, toggleCouponStatus } from "@/lib/services/cart-coupons";
import { DiscountType } from "@/types";

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    if (body.action === "toggle" && body.id) {
      await toggleCouponStatus(Number(body.id));
      return NextResponse.json({ success: true });
    }

    const Code = String(body.Code || "").trim().toUpperCase();
    const Type = Number(body.Type ?? 0) as DiscountType;
    const Value = Number(body.Value ?? 0);
    const StartDate = new Date(body.StartDate);
    const EndDate = new Date(body.EndDate);
    const IsGlobal = Boolean(body.IsGlobal);
    const ProductId = !IsGlobal && body.ProductId ? Number(body.ProductId) : null;
    const IsActive = body.IsActive !== false;

    if (!Code || isNaN(StartDate.getTime()) || isNaN(EndDate.getTime())) {
      return NextResponse.json({ success: false, message: "Code and valid dates are required." }, { status: 400 });
    }
    if (EndDate < StartDate) {
      return NextResponse.json({ success: false, message: "End date must be after start date." }, { status: 400 });
    }

    if (body.Id && Number(body.Id) > 0) {
      await updateCoupon(Number(body.Id), { Code, Type, Value, StartDate, EndDate, IsGlobal, ProductId, IsActive });
      return NextResponse.json({ success: true, id: Number(body.Id) });
    } else {
      const id = await createCoupon({ Code, Type, Value, StartDate, EndDate, IsGlobal, ProductId, IsActive });
      return NextResponse.json({ success: true, id });
    }
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Failed to save coupon" },
      { status: 500 }
    );
  }
}
