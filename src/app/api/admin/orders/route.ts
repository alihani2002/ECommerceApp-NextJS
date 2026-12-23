import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { updateOrderStatus, softDeleteOrder } from "@/lib/services/orders";
import { createBostaShipment, terminateBostaShipment, tryAutoCreateBosta } from "@/lib/services/bosta";
import { OrderStatus } from "@/types";

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const id = Number(body.id);
    const action = String(body.action || "");
    if (!id || isNaN(id)) {
      return NextResponse.json({ success: false, message: "Invalid order ID" }, { status: 400 });
    }

    if (action === "confirm" || action === "markAsSeen") {
      const est = body.estimatedDeliveryTime ? new Date(body.estimatedDeliveryTime) : null;
      await updateOrderStatus(id, OrderStatus.Seen, est);
      const bosta = await tryAutoCreateBosta(id);
      return NextResponse.json({
        success: true,
        message: bosta.attempted ? bosta.message : "Order confirmed.",
      });
    }

    if (action === "ship") {
      await updateOrderStatus(id, OrderStatus.Shipped);
      return NextResponse.json({ success: true, message: "Order marked as shipped." });
    }

    if (action === "deliver") {
      await updateOrderStatus(id, OrderStatus.Delivered);
      return NextResponse.json({ success: true, message: "Order marked as delivered." });
    }

    if (action === "cancel") {
      await updateOrderStatus(id, OrderStatus.Cancelled);
      return NextResponse.json({ success: true, message: "Order cancelled." });
    }

    if (action === "delete") {
      await softDeleteOrder(id);
      return NextResponse.json({ success: true, message: "Order deleted." });
    }

    if (action === "createBosta") {
      const res = await createBostaShipment(id);
      return NextResponse.json(res, { status: res.success ? 200 : 400 });
    }

    if (action === "terminateBosta") {
      const res = await terminateBostaShipment(id);
      return NextResponse.json(res, { status: res.success ? 200 : 400 });
    }

    return NextResponse.json({ success: false, message: "Unknown action" }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Order update failed" },
      { status: 500 }
    );
  }
}
