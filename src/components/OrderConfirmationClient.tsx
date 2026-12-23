"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import type { Order } from "@/types";
import { OrderStatusLabels } from "@/types";
import { useStore } from "@/components/StoreProvider";

export function OrderConfirmationClient({
  order,
  whatsappNumber,
}: {
  order: Order;
  whatsappNumber: string;
}) {
  const { t } = useStore();

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("guest_orders") || "[]") as Array<{ id: number }>;
      if (!saved.some((o) => o.id === order.Id)) {
        const entry = {
          id: order.Id,
          date: new Date(order.OrderDate).toISOString().slice(0, 16).replace("T", " "),
          total: Number(order.TotalAmount).toFixed(2),
          status: OrderStatusLabels[order.Status] || "Pending",
          address: order.RequiredAddress,
        };
        localStorage.setItem("guest_orders", JSON.stringify([entry, ...saved]));
      }
    } catch {
      // ignore
    }

    if (typeof window !== "undefined" && (window as unknown as { fbq?: (...args: unknown[]) => void }).fbq) {
      (window as unknown as { fbq: (...args: unknown[]) => void }).fbq("track", "Purchase", {
        content_ids: order.OrderItems.map((i) => String(i.ProductId)),
        content_type: "product",
        value: Number(order.TotalAmount),
        currency: "EGP",
        num_items: order.OrderItems.reduce((s, i) => s + i.Quantity, 0),
      });
    }
  }, [order]);

  const shippingSum = order.OrderItems.reduce((s, i) => s + Number(i.ShippingPrice || 0), 0);
  const confirmationItems = order.OrderItems.map(
    (item) => `- ${item.ProductName} (${item.SizeName || "Default"}) x ${item.Quantity}`
  ).join("\n");
  const confirmationMessage = `Hello, I would like to confirm my order.\n\nOrder: #${order.Id}\nName: ${
    order.FirstName || ""
  } ${order.LastName || ""}\nPhone: ${order.RequiredPhoneNumber}\nAddress: ${
    order.RequiredAddress
  }\n\nItems:\n${confirmationItems}\n\nShipping: ${Math.round(shippingSum)} L.E\nTotal: ${Math.round(
    order.TotalAmount
  )} L.E`;

  const whatsappOrderUrl = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(confirmationMessage)}`
    : null;

  return (
    <>
      <div className="hero">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8 text-center">
              <div className="intro-excerpt">
                <h1>{t("orderConfirmed")}</h1>
                <p className="mb-0">{t("thankYouPurchase")}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="untree_co-section py-5">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-6">
              <div className="card shadow-lg border-0 mb-4 overflow-hidden" style={{ borderRadius: 20 }}>
                <div className="card-body p-5 text-center">
                  <div className="mb-4">
                    <div
                      style={{
                        width: 80,
                        height: 80,
                        background: "linear-gradient(135deg, #1F3327 0%, #2d4a3d 100%)",
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        margin: "0 auto",
                      }}
                    >
                      <i className="bi bi-check-lg text-white" style={{ fontSize: 40 }}></i>
                    </div>
                  </div>

                  <h2 className="fw-bold mb-2">{t("orderConfirmed")}</h2>
                  <p className="text-muted mb-4">{t("thankYouPurchase")}</p>

                  <div className="bg-light p-3 rounded-3 mb-4 d-inline-block">
                    <span className="text-muted small text-uppercase fw-bold d-block mb-1">Order ID</span>
                    <span className="fs-4 fw-bold text-dark">#{order.Id}</span>
                  </div>

                  {whatsappOrderUrl && (
                    <>
                      <a
                        href={whatsappOrderUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-success btn-lg w-100 fw-bold mb-3 shadow-sm"
                      >
                        <i className="bi bi-whatsapp me-2"></i>Confirm Your Order on WhatsApp
                      </a>
                      <p className="small text-muted mb-3">
                        Your selected products, sizes, quantities, address, and total are added automatically.
                      </p>
                    </>
                  )}

                  <p className="alert alert-info border-0 mb-0 fw-bold">
                    <i className="bi bi-camera me-2"></i>Please take a screenshot of your Order ID, as you will need
                    it to track your order.
                  </p>
                </div>

                <div className="card-footer bg-light p-4 text-center border-top">
                  <div className="row g-2">
                    <div className="col-4">
                      <small className="text-muted d-block text-uppercase" style={{ fontSize: 10 }}>
                        Date
                      </small>
                      <strong>{new Date(order.OrderDate).toLocaleDateString()}</strong>
                    </div>
                    <div className="col-4">
                      <small className="text-muted d-block text-uppercase" style={{ fontSize: 10 }}>
                        {t("shipping")}
                      </small>
                      <strong>{shippingSum === 0 ? "Free · مجاني" : `${Math.round(shippingSum)} L.E`}</strong>
                    </div>
                    <div className="col-4">
                      <small className="text-muted d-block text-uppercase" style={{ fontSize: 10 }}>
                        {t("total")}
                      </small>
                      <strong>{Math.round(order.TotalAmount)} L.E</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-center">
                <Link href="/shop" className="btn btn-link text-decoration-none text-muted">
                  <i className="bi bi-arrow-left me-2"></i>
                  {t("continueShopping")}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
