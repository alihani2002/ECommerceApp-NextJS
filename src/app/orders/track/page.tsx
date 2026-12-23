"use client";

import React, { useState } from "react";
import type { OrderItem } from "@/types";

interface TrackingResult {
  orderNumber: number;
  orderDate: string;
  status: string;
  estimatedDeliveryTime: string | null;
  customerName: string;
  email: string | null;
  phoneNumber: string;
  shippingAddress: string;
  orderNotes: string | null;
  totalAmount: number;
  discountAmount: number;
  bostaTrackingNumber: string | null;
  bostaStateName: string | null;
  items: OrderItem[];
}

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackingResult | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "track",
          orderNumber: Number(orderNumber),
          phoneNumber,
        }),
      });
      const data = await res.json();
      if (data.success && data.result) {
        setResult(data.result);
      } else {
        setError(data.message || "Order not found.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="py-5" style={{ minHeight: "65vh", background: "#f7f7f8" }}>
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-lg-7 col-xl-6">
            <div className="text-center mb-4">
              <h1 className="h2 fw-bold">Track your order</h1>
              <p className="text-muted mb-0">Enter your order number and the phone number used at checkout.</p>
            </div>

            <div className="card border-0 shadow-sm rounded-3">
              <div className="card-body p-4 p-md-5">
                {error && <div className="alert alert-danger mb-3">{error}</div>}
                <form onSubmit={handleSubmit}>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Order Number</label>
                    <input
                      type="number"
                      min={1}
                      required
                      className="form-control"
                      placeholder="Example: 1024"
                      value={orderNumber}
                      onChange={(e) => setOrderNumber(e.target.value)}
                    />
                  </div>
                  <div className="mb-4">
                    <label className="form-label fw-semibold">Phone Number</label>
                    <input
                      type="tel"
                      required
                      className="form-control"
                      placeholder="Example: 01012345678"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                    />
                  </div>
                  <button type="submit" disabled={loading} className="btn btn-dark w-100 py-2">
                    {loading ? "Searching..." : "Track my order"} <i className="bi bi-arrow-right ms-1"></i>
                  </button>
                </form>
              </div>
            </div>

            {result && (
              <div className="card border-0 shadow-sm rounded-3 mt-4">
                <div className="card-body p-4">
                  <div className="d-flex justify-content-between align-items-start border-bottom pb-3 mb-3">
                    <div>
                      <span className="text-muted d-block small">Order</span>
                      <strong>#{result.orderNumber}</strong>
                    </div>
                    <span className="badge text-bg-dark px-3 py-2">{result.status}</span>
                  </div>

                  {result.bostaTrackingNumber && (
                    <div className="alert alert-light border d-flex justify-content-between align-items-center py-2 px-3 mb-3">
                      <div className="small">
                        <strong>Bosta Tracking:</strong> {result.bostaTrackingNumber}
                        {result.bostaStateName && <span className="text-muted ms-2">({result.bostaStateName})</span>}
                      </div>
                      <a
                        href={`https://bosta.co/tracking-shipments?shipment-number=${result.bostaTrackingNumber}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-sm btn-outline-dark"
                      >
                        Track Courier
                      </a>
                    </div>
                  )}

                  <div className="row g-3 small">
                    <div className="col-sm-6">
                      <span className="text-muted d-block">Placed on</span>
                      <strong>{new Date(result.orderDate).toLocaleDateString()}</strong>
                    </div>
                    <div className="col-sm-6">
                      <span className="text-muted d-block">Estimated delivery</span>
                      <strong>
                        {result.estimatedDeliveryTime
                          ? new Date(result.estimatedDeliveryTime).toLocaleDateString()
                          : "3 - 5 Working Days"}
                      </strong>
                    </div>
                  </div>

                  <div className="row g-3 small border-top mt-3 pt-3">
                    <div className="col-sm-6">
                      <span className="text-muted d-block">Customer</span>
                      <strong>{result.customerName}</strong>
                      <span className="d-block">{result.phoneNumber}</span>
                    </div>
                    <div className="col-sm-6">
                      <span className="text-muted d-block">Delivery address</span>
                      <strong>{result.shippingAddress}</strong>
                    </div>
                  </div>

                  <div className="border-top mt-3 pt-3">
                    <h2 className="h6 fw-bold mb-3">Items ordered</h2>
                    {result.items.map((item) => (
                      <div key={item.Id} className="d-flex justify-content-between gap-3 mb-2 small">
                        <div>
                          <strong>{item.ProductName}</strong>
                          <span className="text-muted d-block">
                            {item.SizeName || "Default size"} × {item.Quantity}
                          </span>
                        </div>
                        <strong>{Math.round(item.Price * item.Quantity)} L.E</strong>
                      </div>
                    ))}
                    <div className="d-flex justify-content-between border-top pt-2 mt-2 small">
                      <span>Shipping</span>
                      <strong>
                        {Math.round(result.items.reduce((s, i) => s + Number(i.ShippingPrice || 0), 0))} L.E
                      </strong>
                    </div>
                    {result.discountAmount > 0 && (
                      <div className="d-flex justify-content-between text-success small mt-1">
                        <span>Discount</span>
                        <strong>-{Math.round(result.discountAmount)} L.E</strong>
                      </div>
                    )}
                    <div className="d-flex justify-content-between pt-2 mt-2">
                      <span className="fw-bold">Order total</span>
                      <strong className="fs-5">{Math.round(result.totalAmount)} L.E</strong>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
