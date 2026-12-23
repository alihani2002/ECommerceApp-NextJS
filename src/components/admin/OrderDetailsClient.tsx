"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Order } from "@/types";
import { OrderStatus, OrderStatusLabels } from "@/types";

export function OrderDetailsClient({ order }: { order: Order }) {
  const router = useRouter();
  const [estDate, setEstDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  async function runAction(action: string, extra?: Record<string, unknown>) {
    if (action === "cancel" && !confirm("Cancel this order?")) return;
    if (action === "terminateBosta" && !confirm("Terminate Bosta shipment and cancel order?")) return;
    if (action === "delete" && !confirm("Permanently delete this order?")) return;

    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: order.Id, action, ...extra }),
      });
      const data = await res.json();
      if (action === "delete" && data.success) {
        router.push("/admin/ManageOrders");
        return;
      }
      setFeedback({ text: data.message || (data.success ? "Updated!" : "Failed"), ok: Boolean(data.success) });
      router.refresh();
    } catch {
      setFeedback({ text: "Request failed.", ok: false });
    } finally {
      setBusy(false);
    }
  }

  const customerName =
    `${order.FirstName || ""} ${order.LastName || ""}`.trim() || order.UserName || "Guest";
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
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h3 mb-0 fw-bold">Order #{order.Id}</h1>
        <Link href="/admin/ManageOrders" className="btn btn-outline-secondary">
          <i className="bi bi-arrow-left me-1"></i>Back to Orders
        </Link>
      </div>

      {feedback && (
        <div className={`alert ${feedback.ok ? "alert-success" : "alert-danger"} mb-4`}>{feedback.text}</div>
      )}

      <div className="row g-4">
        <div className="col-lg-8">
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white py-3">
              <h6 className="m-0 fw-bold text-primary">Order Items</h6>
            </div>
            <div className="card-body">
              <div className="table-responsive">
                <table className="table table-bordered align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Product Name</th>
                      <th>Size</th>
                      <th>Quantity</th>
                      <th>Unit Price</th>
                      <th>Shipping</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.OrderItems.map((item) => (
                      <tr key={item.Id}>
                        <td className="fw-bold">{item.ProductName}</td>
                        <td>
                          {item.SizeName ? (
                            <span className="badge bg-dark">{item.SizeName}</span>
                          ) : (
                            <small className="text-muted">Standard</small>
                          )}
                        </td>
                        <td className="text-center">{item.Quantity}</td>
                        <td>{Math.round(item.Price)} L.E</td>
                        <td>{Math.round(item.ShippingPrice)} L.E</td>
                        <td className="fw-bold">
                          {Math.round(item.Price * item.Quantity + item.ShippingPrice)} L.E
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    {order.DiscountAmount > 0 && (
                      <tr>
                        <td colSpan={5} className="text-end fw-bold text-success">
                          Discount {order.CouponCode ? `(${order.CouponCode})` : ""}:
                        </td>
                        <td className="fw-bold text-success">-{Math.round(order.DiscountAmount)} L.E</td>
                      </tr>
                    )}
                    <tr>
                      <td colSpan={5} className="text-end fw-bold">
                        Total Amount:
                      </td>
                      <td className="fw-bold fs-5 text-primary">{Math.round(order.TotalAmount)} L.E</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          {/* Customer Details */}
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-header bg-white py-3">
              <h6 className="m-0 fw-bold text-primary">Customer Details</h6>
            </div>
            <div className="card-body">
              <h5 className="fw-bold mb-1">{customerName}</h5>
              <small className="text-muted d-block mb-3">{order.Email || order.UserEmail || "Guest Checkout"}</small>
              <hr />
              <div className="mb-2">
                <strong className="text-muted small text-uppercase d-block">Shipping Address:</strong>
                <span>{order.RequiredAddress}</span>
                {order.State && <div className="text-muted small">{order.State}, Egypt</div>}
              </div>
              <div className="mb-2">
                <strong className="text-muted small text-uppercase d-block">Phone Number:</strong>
                <span>{order.RequiredPhoneNumber}</span>
              </div>
              {order.OrderNotes && (
                <div className="mb-2">
                  <strong className="text-muted small text-uppercase d-block">Order Notes:</strong>
                  <span className="fst-italic text-muted">{order.OrderNotes}</span>
                </div>
              )}
              <div>
                <strong className="text-muted small text-uppercase d-block">Order Date:</strong>
                <span>{new Date(order.OrderDate).toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Bosta Courier Card */}
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-header bg-white py-3">
              <h6 className="m-0 fw-bold text-primary">
                <i className="bi bi-box-seam me-1"></i>Bosta Shipping
              </h6>
            </div>
            <div className="card-body">
              {!order.BostaDeliveryId ? (
                <>
                  <p className="small text-muted">
                    No Bosta shipment yet. COD amount: <strong>{Math.round(order.TotalAmount)} L.E</strong>
                  </p>
                  {order.Status !== OrderStatus.Cancelled && order.Status !== OrderStatus.Delivered && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction("createBosta")}
                      className="btn btn-dark w-100 fw-bold"
                    >
                      <i className="bi bi-send me-1"></i>Send to Bosta
                    </button>
                  )}
                </>
              ) : (
                <>
                  <div className="mb-2">
                    <span className="text-muted small text-uppercase fw-bold d-block">Tracking #</span>
                    <strong>{order.BostaTrackingNumber}</strong>
                  </div>
                  <div className="mb-2">
                    <span className="text-muted small text-uppercase fw-bold d-block">Bosta State</span>
                    <span>{order.BostaStateName || "Created"}</span>
                  </div>
                  {order.BostaExceptionReason && (
                    <div className="text-danger small mb-2">{order.BostaExceptionReason}</div>
                  )}
                  <a
                    href={`https://bosta.co/tracking-shipments?shipment-number=${order.BostaTrackingNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline-secondary w-100 mb-2"
                  >
                    <i className="bi bi-geo-alt me-1"></i>Track on Bosta
                  </a>
                  {order.Status !== OrderStatus.Cancelled && order.Status !== OrderStatus.Delivered && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction("terminateBosta")}
                      className="btn btn-outline-danger w-100"
                    >
                      Terminate Shipment
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Order Status Controls */}
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white py-3">
              <h6 className="m-0 fw-bold text-primary">Order Status</h6>
            </div>
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <span className="text-muted small text-uppercase fw-bold">Current Status:</span>
                <span className={`badge fs-6 ${badge}`}>{OrderStatusLabels[order.Status]}</span>
              </div>

              {!order.IsSeenByAdmin && (
                <div className="mb-3">
                  <label className="form-label small text-uppercase fw-bold text-muted">
                    Est. Delivery Time (Optional)
                  </label>
                  <input
                    type="datetime-local"
                    className="form-control mb-2"
                    value={estDate}
                    onChange={(e) => setEstDate(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction("markAsSeen", { estimatedDeliveryTime: estDate || null })}
                    className="btn btn-success w-100 fw-bold"
                  >
                    <i className="bi bi-check2-circle me-1"></i>Mark as Seen / Confirm
                  </button>
                </div>
              )}

              {(order.Status === OrderStatus.Pending || order.Status === OrderStatus.Seen) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("ship")}
                  className="btn btn-primary w-100 fw-bold mb-2"
                >
                  <i className="bi bi-truck me-1"></i>Mark as Shipped
                </button>
              )}

              {order.Status === OrderStatus.Shipped && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("deliver")}
                  className="btn btn-success w-100 fw-bold mb-2"
                >
                  <i className="bi bi-box-seam me-1"></i>Mark as Delivered
                </button>
              )}

              {order.Status !== OrderStatus.Delivered && order.Status !== OrderStatus.Cancelled && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("cancel")}
                  className="btn btn-outline-warning w-100 fw-bold mb-3"
                >
                  <i className="bi bi-x-circle me-1"></i>Cancel Order
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => runAction("delete")}
                className="btn btn-outline-danger w-100 fw-bold"
              >
                <i className="bi bi-trash me-1"></i>Delete Order
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
