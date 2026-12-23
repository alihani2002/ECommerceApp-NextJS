import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { getUserOrders } from "@/lib/services/orders";
import { OrderStatusLabels } from "@/types";

export const dynamic = "force-dynamic";

export default async function UserOrdersPage() {
  const session = await getSession();
  if (!session) {
    redirect("/orders/guest");
  }

  const orders = await getUserOrders(session.userId);

  return (
    <div className="container py-5" style={{ minHeight: "60vh" }}>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h3 mb-0">My Orders</h1>
        <Link href="/orders/track" className="btn btn-outline-dark btn-sm">
          Track Any Order
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="text-center py-5">
          <p className="text-muted mb-3">You have not placed any orders yet.</p>
          <Link href="/shop" className="btn btn-dark">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead className="table-light">
              <tr>
                <th>Order #</th>
                <th>Date</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.Id}>
                  <td className="fw-bold">#{o.Id}</td>
                  <td>{new Date(o.OrderDate).toLocaleDateString()}</td>
                  <td>{o.OrderItems.reduce((s, i) => s + i.Quantity, 0)} item(s)</td>
                  <td className="fw-bold">{Math.round(o.TotalAmount)} L.E</td>
                  <td>
                    <span className="badge bg-dark">{OrderStatusLabels[o.Status] || "Pending"}</span>
                  </td>
                  <td className="text-end">
                    <Link href={`/cart/order-confirmation/${o.Id}`} className="btn btn-sm btn-outline-dark">
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
