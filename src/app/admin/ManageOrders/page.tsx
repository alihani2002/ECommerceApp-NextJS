import { getAllOrders } from "@/lib/services/orders";
import { OrderStatus } from "@/types";
import { OrdersTableClient } from "@/components/admin/OrdersTableClient";

export const dynamic = "force-dynamic";

export default async function ManageOrdersPage() {
  const orders = await getAllOrders();
  const active = orders.filter(
    (o) => o.Status !== OrderStatus.Delivered && o.Status !== OrderStatus.Cancelled
  );
  return <OrdersTableClient title="Open Orders" orders={active} />;
}
