import { notFound } from "next/navigation";
import { getOrderById } from "@/lib/services/orders";
import { OrderDetailsClient } from "@/components/admin/OrderDetailsClient";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const orderId = Number(id);
  if (isNaN(orderId)) notFound();

  const order = await getOrderById(orderId);
  if (!order) notFound();

  return <OrderDetailsClient order={order} />;
}
