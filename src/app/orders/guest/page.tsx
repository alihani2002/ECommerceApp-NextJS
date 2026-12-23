"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

interface SavedGuestOrder {
  id: number;
  date: string;
  total: string;
  status: string;
  address: string;
}

export default function GuestOrdersPage() {
  const [orders, setOrders] = useState<SavedGuestOrder[]>([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("guest_orders") || "[]");
      if (Array.isArray(saved)) setOrders(saved);
    } catch {
      // ignore
    }
  }, []);

  return (
    <div className="container py-5" style={{ minHeight: "60vh" }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h2>Guest Order History</h2>
          <p className="text-muted mb-0">Orders placed on this browser/device.</p>
        </div>
        <Link href="/orders/track" className="btn btn-outline-dark btn-sm">
          <i className="bi bi-truck me-1"></i>Track by Order #
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="alert alert-info">
          You have no saved orders on this device. <Link href="/shop">Start Shopping</Link>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead className="table-dark">
              <tr>
                <th>Order #</th>
                <th>Date</th>
                <th>Total</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>#{o.id}</td>
                  <td>{o.date}</td>
                  <td className="fw-bold">{Math.round(parseFloat(o.total || "0"))} L.E</td>
                  <td>
                    <span className="badge bg-secondary">{o.status}</span>
                  </td>
                  <td>
                    <Link href={`/cart/order-confirmation/${o.id}`} className="btn btn-sm btn-outline-dark">
                      View Details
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
