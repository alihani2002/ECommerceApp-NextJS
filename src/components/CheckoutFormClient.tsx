"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { ShippingRate, Product } from "@/types";
import { getEffectivePrice, isDiscountActive, PageViewType } from "@/types";
import { useStore } from "@/components/StoreProvider";
import { FreeShippingBadge, PageTracker } from "@/components/SharedWidgets";

export function CheckoutFormClient({
  mode,
  shippingRates,
  buyNowProduct,
  buyNowSizeId,
}: {
  mode: "cart" | "buyNow";
  shippingRates: ShippingRate[];
  buyNowProduct?: Product;
  buyNowSizeId?: number | null;
}) {
  const router = useRouter();
  const { t, cartItems, refreshCart } = useStore();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [stateGov, setStateGov] = useState("");
  const [address, setAddress] = useState("");
  const [orderNotes, setOrderNotes] = useState("");

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponMsg, setCouponMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "cart") {
      fetch("/api/cart", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (d.couponCode) {
            setAppliedCoupon(d.couponCode);
            setDiscountAmount(Number(d.discount || 0));
          }
        })
        .catch(() => {});
    }
  }, [mode]);

  const selectedSize =
    mode === "buyNow" && buyNowProduct
      ? (buyNowSizeId ? buyNowProduct.Sizes.find((s) => s.Id === buyNowSizeId) : null) ||
        buyNowProduct.Sizes[0] ||
        null
      : null;

  const itemsSubtotal =
    mode === "buyNow" && buyNowProduct
      ? Math.round(getEffectivePrice(buyNowProduct))
      : cartItems.reduce((sum, i) => sum + getEffectivePrice(i.Product) * i.Quantity, 0);

  const freeShipping =
    mode === "buyNow" && buyNowProduct
      ? buyNowProduct.HasFreeShipping
      : cartItems.some((i) => i.Product.HasFreeShipping);

  const selectedRate = shippingRates.find((r) => r.Governorate === stateGov);
  const shippingFee = freeShipping ? 0 : selectedRate ? Number(selectedRate.Price) : 0;
  const finalTotal = Math.max(0, Math.round(itemsSubtotal - discountAmount)) + shippingFee;

  async function handleApplyCoupon() {
    if (!couponInput.trim()) {
      setCouponMsg({ text: "Please enter a discount code.", ok: false });
      return;
    }

    if (mode === "buyNow" && buyNowProduct) {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "previewBuyNowCoupon",
          productId: buyNowProduct.Id,
          code: couponInput.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setAppliedCoupon(couponInput.trim().toUpperCase());
        setDiscountAmount(Number(data.discount || 0));
        setCouponMsg(null);
      } else {
        setCouponMsg({ text: data.message || "Invalid coupon.", ok: false });
      }
    } else {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "applyCoupon", code: couponInput.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        const cartRes = await fetch("/api/cart", { cache: "no-store" }).then((r) => r.json());
        setAppliedCoupon(cartRes.couponCode);
        setDiscountAmount(Number(cartRes.discount || 0));
        setCouponMsg({ text: "Coupon applied!", ok: true });
      } else {
        setCouponMsg({ text: data.message || "Invalid coupon.", ok: false });
      }
    }
  }

  async function handleRemoveCoupon() {
    if (mode === "cart") {
      await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "removeCoupon" }),
      });
    }
    setAppliedCoupon(null);
    setDiscountAmount(0);
    setCouponInput("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const payload =
        mode === "buyNow" && buyNowProduct
          ? {
              action: "buyNow",
              productId: buyNowProduct.Id,
              sizeId: selectedSize?.Id || null,
              quantity: 1,
              firstName,
              lastName,
              phoneNumber,
              state: stateGov,
              address,
              orderNotes,
              couponCode: appliedCoupon,
              country: "Egypt",
            }
          : {
              action: "checkoutCart",
              firstName,
              lastName,
              phoneNumber,
              state: stateGov,
              address,
              orderNotes,
              couponCode: appliedCoupon,
              country: "Egypt",
            };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success && data.orderId) {
        if (mode === "cart") await refreshCart();
        router.push(`/cart/order-confirmation/${data.orderId}`);
      } else {
        setErrorMsg(data.message || "Could not place order.");
        setSubmitting(false);
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  if (mode === "cart" && cartItems.length === 0) {
    return (
      <div className="container py-5 text-center">
        <h3>{t("emptyCart")}</h3>
        <Link href="/shop" className="btn btn-dark mt-3">
          {t("startShopping")}
        </Link>
      </div>
    );
  }

  return (
    <div className="bn-page">
      <PageTracker pageType={PageViewType.Checkout} />
      <h1 className="bn-title">{t("checkout")}</h1>
      <p className="bn-sub">{t("cashOnDelivery")} &middot; Enter your details to confirm your order.</p>

      {errorMsg && <div className="alert alert-danger">{errorMsg}</div>}

      <form onSubmit={handleSubmit}>
        <div className="row g-4">
          {/* Order Summary */}
          <div className="col-lg-5 order-lg-2">
            <div className="bn-summary">
              <div className="bn-card">
                <h2>
                  <i className="bi bi-bag-check"></i>Order Summary
                </h2>

                {mode === "buyNow" && buyNowProduct ? (
                  <div className="bn-product">
                    {buyNowProduct.Images[0]?.ImageUrl && (
                      <img src={buyNowProduct.Images[0].ImageUrl} alt={buyNowProduct.Name} />
                    )}
                    <div>
                      <p className="bn-product-name">{buyNowProduct.Name}</p>
                      <span className="bn-muted">
                        Qty: 1{selectedSize ? ` · Size: ${selectedSize.SizeName}` : ""}
                      </span>
                      {buyNowProduct.HasFreeShipping && (
                        <div>
                          <FreeShippingBadge />
                        </div>
                      )}
                    </div>
                    <span className="bn-product-price">
                      {isDiscountActive(buyNowProduct.DiscountPercentage, buyNowProduct.DiscountExpiryDate) && (
                        <span className="bn-old">{Math.round(Number(buyNowProduct.BasePrice ?? 0))} L.E</span>
                      )}
                      {itemsSubtotal} L.E
                    </span>
                  </div>
                ) : (
                  cartItems.map((item) => (
                    <div key={item.Id} className="bn-product">
                      {item.Product.Images[0]?.ImageUrl && (
                        <img src={item.Product.Images[0].ImageUrl} alt={item.Product.Name} />
                      )}
                      <div>
                        <p className="bn-product-name">{item.Product.Name}</p>
                        <span className="bn-muted">
                          Qty: {item.Quantity}
                          {item.ProductSize ? ` · Size: ${item.ProductSize.SizeName}` : ""}
                        </span>
                        {item.Product.HasFreeShipping && (
                          <div>
                            <FreeShippingBadge />
                          </div>
                        )}
                      </div>
                      <span className="bn-product-price">
                        {Math.round(item.Quantity * getEffectivePrice(item.Product))} L.E
                      </span>
                    </div>
                  ))
                )}

                <div className="bn-row">
                  <span>{t("subtotal")}</span>
                  <span>{Math.round(itemsSubtotal)} L.E</span>
                </div>

                <div className="bn-row">
                  <span>
                    {t("shipping")}{" "}
                    <span className="bn-muted d-block">
                      {freeShipping ? "Free shipping on this order" : "By Governorate"}
                    </span>
                  </span>
                  {freeShipping ? (
                    <span className="text-success fw-bold">Free · شحن مجاني</span>
                  ) : stateGov ? (
                    <span>{Math.round(shippingFee)} L.E</span>
                  ) : (
                    <span className="bn-muted">{t("selectGovernorate")}</span>
                  )}
                </div>

                {discountAmount > 0 && (
                  <div className="bn-row text-success">
                    <span>
                      Coupon ({appliedCoupon}){" "}
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="btn btn-sm btn-link text-danger p-0 ms-1"
                      >
                        (Remove)
                      </button>
                    </span>
                    <span>-{Math.round(discountAmount)} L.E</span>
                  </div>
                )}

                <div className="bn-row">
                  <span className="bn-total">{t("total")}</span>
                  <span className="bn-total">{Math.round(finalTotal)} L.E</span>
                </div>

                {discountAmount === 0 && (
                  <div className="mt-2">
                    <label className="form-label">{t("discountCode")}</label>
                    {couponMsg && (
                      <div className={`alert ${couponMsg.ok ? "alert-success" : "alert-danger"} p-2 small mb-2`}>
                        {couponMsg.text}
                      </div>
                    )}
                    <div className="bn-coupon">
                      <input
                        type="text"
                        className="form-control bn-ltr"
                        placeholder="Enter code"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                      />
                      <button type="button" onClick={handleApplyCoupon} className="btn-apply">
                        {t("apply")}
                      </button>
                    </div>
                  </div>
                )}

                <button type="submit" disabled={submitting} className="bn-submit d-none d-lg-block">
                  {submitting ? "Processing..." : t("confirmOrder")}
                </button>
              </div>
            </div>
          </div>

          {/* Delivery Details */}
          <div className="col-lg-7 order-lg-1">
            <div className="bn-card">
              <h2>
                <i className="bi bi-person"></i>
                {t("contactInfo")}
              </h2>
              <div className="row g-3">
                <div className="col-sm-6">
                  <label className="form-label">
                    {t("firstName")} <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </div>
                <div className="col-sm-6">
                  <label className="form-label">
                    {t("lastName")} <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </div>
                <div className="col-12">
                  <label className="form-label">
                    {t("phoneNumber")} <span className="text-danger">*</span>
                  </label>
                  <input
                    type="tel"
                    className="form-control bn-ltr"
                    required
                    placeholder="01xxxxxxxxx"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="bn-card">
              <h2>
                <i className="bi bi-geo-alt"></i>
                {t("deliveryAddress")}
              </h2>
              <div className="row g-3">
                <div className="col-12">
                  <label className="form-label">
                    {t("governorate")} <span className="text-danger">*</span>
                  </label>
                  <select
                    className="form-select"
                    required
                    value={stateGov}
                    onChange={(e) => setStateGov(e.target.value)}
                  >
                    <option value="">{t("selectGovernorate")}</option>
                    {shippingRates.map((r) => (
                      <option key={r.Id} value={r.Governorate}>
                        {r.Governorate} ({Math.round(r.Price)} L.E)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-12">
                  <label className="form-label">
                    {t("detailedAddress")} <span className="text-danger">*</span>
                  </label>
                  <textarea
                    className="form-control"
                    rows={2}
                    required
                    placeholder="Street, building number, floor, apartment"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
                <div className="col-12">
                  <label className="form-label">
                    {t("orderNotes")} <span className="text-muted fw-normal">(Optional)</span>
                  </label>
                  <textarea
                    className="form-control"
                    rows={2}
                    placeholder="Any special notes or delivery instructions?"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="bn-card">
              <h2>
                <i className="bi bi-cash-coin"></i>Payment Method
              </h2>
              <label className="bn-cod">
                <input type="radio" className="form-check-input" checked readOnly />
                <span>
                  <strong>{t("cashOnDelivery")}</strong>
                  <span className="bn-muted d-block">Pay when your order arrives.</span>
                </span>
              </label>
              <button type="submit" disabled={submitting} className="bn-submit d-lg-none mt-3">
                {submitting ? "Processing..." : t("confirmOrder")}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
