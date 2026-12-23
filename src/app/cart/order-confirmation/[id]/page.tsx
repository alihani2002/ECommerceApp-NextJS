import { notFound, redirect } from "next/navigation";
import { getOrderById } from "@/lib/services/orders";
import { getSiteSettings } from "@/lib/services/settings";
import { getSession } from "@/lib/auth";
import { normalizeWhatsAppDigits } from "@/lib/i18n";
import { OrderConfirmationClient } from "@/components/OrderConfirmationClient";

export const dynamic = "force-dynamic";

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const orderId = Number(id);
  if (isNaN(orderId)) notFound();

  const [order, settings, session] = await Promise.all([
    getOrderById(orderId),
    getSiteSettings(),
    getSession(),
  ]);
  if (!order) notFound();

  const isAdmin = Boolean(session?.roles?.some((r) => r.toLowerCase() === "admin"));
  if (order.UserId && order.UserId !== session?.userId && !isAdmin) {
    redirect(`/login?returnUrl=/cart/order-confirmation/${order.Id}`);
  }

  const waDigits = normalizeWhatsAppDigits(settings.WhatsAppNumber, settings.PhoneNumber);
  return <OrderConfirmationClient order={order} whatsappNumber={waDigits} />;
}
