import { NextRequest, NextResponse } from "next/server";
import {
  validateTelegramCallback,
  completeTelegramCallback,
  createTelegramShipKeyboard,
  createTelegramDeliverKeyboard,
  updateTelegramOrderActionMessages,
} from "@/lib/services/telegram";
import { decideOrderActionFromTelegram } from "@/lib/services/orders";
import { tryAutoCreateBosta } from "@/lib/services/bosta";
import { OrderStatus } from "@/types";

export async function POST(req: NextRequest) {
  let update: Record<string, unknown>;
  try {
    update = await req.json();
  } catch {
    return NextResponse.json({ ok: true });
  }

  const callback = update?.callback_query as Record<string, unknown> | undefined;
  if (!callback) return NextResponse.json({ ok: true });

  const callbackId = typeof callback.id === "string" ? callback.id : "";
  const callbackData = typeof callback.data === "string" ? callback.data : "";
  if (!callbackId) return NextResponse.json({ ok: true });

  const parsed = await validateTelegramCallback(callbackData);
  if (!parsed.valid) {
    await completeTelegramCallback(callbackId, "This action is invalid or has expired.");
    return NextResponse.json({ ok: true });
  }

  const decision = await decideOrderActionFromTelegram(parsed.orderId, parsed.action);
  let statusText = "";
  let nextKeyboard: unknown = null;
  let labelStatus = String(decision.status);

  switch (decision.status) {
    case OrderStatus.Seen: {
      statusText = `✅ <b>Order #${parsed.orderId} Confirmed</b>\nOrder has been confirmed. Tap below when ready to ship.`;
      const bostaRes = await tryAutoCreateBosta(parsed.orderId);
      if (bostaRes.attempted) {
        statusText += bostaRes.success ? `\n📦 ${bostaRes.message}` : `\n⚠️ Bosta: ${bostaRes.message}`;
      }
      nextKeyboard = await createTelegramShipKeyboard(parsed.orderId);
      labelStatus = "Confirmed";
      break;
    }
    case OrderStatus.Shipped: {
      statusText = `🚚 <b>Order #${parsed.orderId} Shipped</b>\nOrder has been marked as shipped.`;
      nextKeyboard = await createTelegramDeliverKeyboard(parsed.orderId);
      labelStatus = "Shipped";
      break;
    }
    case OrderStatus.Delivered: {
      statusText = `📦 <b>Order #${parsed.orderId} Delivered</b>\nOrder completed successfully.`;
      nextKeyboard = null;
      labelStatus = "Delivered";
      break;
    }
    case OrderStatus.Cancelled: {
      statusText = `❌ <b>Order #${parsed.orderId} Cancelled</b>\nOrder has been cancelled.`;
      nextKeyboard = null;
      labelStatus = "Cancelled";
      break;
    }
    default: {
      statusText = `ℹ️ <b>Order #${parsed.orderId} Status: ${decision.status}</b>`;
      nextKeyboard = null;
      break;
    }
  }

  await updateTelegramOrderActionMessages(parsed.orderId, statusText, nextKeyboard);
  await completeTelegramCallback(callbackId, `Order #${parsed.orderId}: ${labelStatus}`);
  return NextResponse.json({ ok: true });
}
