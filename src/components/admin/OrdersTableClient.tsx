"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Order } from "@/types";
import { OrderStatus, OrderStatusLabels } from "@/types";

export function OrdersTableClient({
  title,
  orders,
}: {
  title: string;
  orders: Order[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const filtered = orders.filter((o) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    const name = `${o.FirstName || ""} ${o.LastName || ""}`.toLowerCase();
    return (
      String(o.Id).includes(q) ||
      name.includes(q) ||
      o.RequiredPhoneNumber.toLowerCase().includes(q) ||
      (o.State || "").toLowerCase().includes(q) ||
      (o.BostaTrackingNumber || "").toLowerCase().includes(q)
    );
  });

  async function runAction(id: number, action: string) {
    if (action === "cancel" && !confirm("Cancel this order?")) return;
    if (action === "delete" && !confirm("Delete this order permanently?")) return;
    setBusyId(id);
    try {
      await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <h1 className="h3 mb-0 fw-bold">{title}</h1>
        <input
          type="search"
          className="form-control"
          style={{ maxWidth: 280 }}
          placeholder="Search order #, name, phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card border-0 shadow-sm">
        <div className="table-responsive p-3">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Order #</th>
                <th>Customer</th>
                <th>Governorate</th>
                <th>Date</th>
                <th>Total</th>
                <th>Status</th>
                <th>Bosta</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((order) => {
                const name = `${order.FirstName || ""} ${order.LastName || ""}`.trim() || "Guest";
                const badge =
                  order.Status === OrderStatus.Pending
                    ? "bg-warning text-dark"
                    : order.Status === OrderStatus.Shipped
                    ? "bg-primary"
                    : order.Status === OrderStatus.Delivered
                    ? "bg-success"
                    : order.Status === OrderStatus.Cancelled
                    ? "bg-danger"
                    : "bg-info";

                return (
                  <tr key={order.Id}>
                    <td className="fw-bold">#{order.Id}</td>
                    <td>
                      <div className="fw-semibold">{name}</div>
                      <small className="text-muted">{order.RequiredPhoneNumber}</small>
                    </td>
                    <td>{order.State || "-"}</td>
                    <td>{new Date(order.OrderDate).toISOString().slice(0, 16).replace("T", " ")}</td>
                    <td className="fw-bold">{Math.round(order.TotalAmount)} L.E</td>
                    <td>
                      <span className={`badge ${badge}`}>{OrderStatusLabels[order.Status]}</span>
                    </td>
                    <td>
                      {order.BostaTrackingNumber ? (
                        <span className="badge bg-dark">{order.BostaTrackingNumber}</span>
                      ) : (
                        <span className="text-muted small">-</span>
                      )}
                    </td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        <Link href={`/admin/OrderDetails/${order.Id}`} className="btn btn-sm btn-outline-dark">
                          Details
                        </Link>
                        {order.Status === OrderStatus.Pending && (
                          <button
                            type="button"
                            disabled={busyId === order.Id}
                            onClick={() => runAction(order.Id, "confirm")}
                            className="btn btn-sm btn-success"
                          >
                            Confirm
                          </button>
                        )}
                        {(order.Status === OrderStatus.Pending || order.Status === OrderStatus.Seen) && (
                          <button
                            type="button"
                            disabled={busyId === order.Id}
                            onClick={() => runAction(order.Id, "ship")}
                            className="btn btn-sm btn-primary"
                          >
                            Ship
                          </button>
                        )}
                        {order.Status === OrderStatus.Shipped && (
                          <button
                            type="button"
                            disabled={busyId === order.Id}
                            onClick={() => runAction(order.Id, "deliver")}
                            className="btn btn-sm btn-success"
                          >
                            Deliver
                          </button>
                        )}
                        {order.Status !== OrderStatus.Delivered && order.Status !== OrderStatus.Cancelled && (
                          <button
                            type="button"
                            disabled={busyId === order.Id}
                            onClick={() => runAction(order.Id, "cancel")}
                            className="btn btn-sm btn-outline-warning"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === order.Id}
                          onClick={() => runAction(order.Id, "delete")}
                          className="btn btn-sm btn-outline-danger"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center text-muted py-4">
                    No matching orders.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
