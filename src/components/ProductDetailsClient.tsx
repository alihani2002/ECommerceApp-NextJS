"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Product, ProductSize } from "@/types";
import { isDiscountActive, getEffectivePrice, PageViewType } from "@/types";
import { formatDescriptionToHtml } from "@/lib/i18n";
import { useStore } from "@/components/StoreProvider";
import { PageTracker } from "@/components/SharedWidgets";

export function ProductDetailsClient({ product }: { product: Product }) {
  const router = useRouter();
  const { t, addItemToCart } = useStore();

  const images = product.Images.length > 0 ? product.Images : [];
  const hasSizes = product.Sizes && product.Sizes.length > 0;
  const hasUnlimitedStock = !product.TrackInventory;
  const availableSizes = hasSizes
    ? product.Sizes.filter((s) => hasUnlimitedStock || s.Stock > 0)
    : [];

  const [activeSlide, setActiveSlide] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);

  const [selectedSizeId, setSelectedSizeId] = useState<number | null>(
    availableSizes[0]?.Id ?? null
  );
  const [quantity, setQuantity] = useState(1);
  const [addedSuccess, setAddedSuccess] = useState(false);

  // Fit guide state
  const fitGuideAvailable = availableSizes.some(
    (s) => s.MinHeightCm != null || s.MaxHeightCm != null || s.MinWeightKg != null || s.MaxWeightKg != null
  );
  const [fitHeight, setFitHeight] = useState("");
  const [fitWeight, setFitWeight] = useState("");
  const [fitMsg, setFitMsg] = useState<{ text: string; color: string } | null>(null);
  const [fitModal, setFitModal] = useState<{ sizeName: string; approximate: boolean } | null>(null);

  // Policy accordions
  const [openPolicy, setOpenPolicy] = useState<"returns" | "shipping" | null>(null);

  const basePrice = Number(product.BasePrice ?? 0);
  const discountActive = isDiscountActive(product.DiscountPercentage, product.DiscountExpiryDate);
  const currentPrice = Math.round(getEffectivePrice(product));

  const selectedSize = availableSizes.find((s) => s.Id === selectedSizeId) || null;
  const quantityLimit = hasSizes
    ? hasUnlimitedStock
      ? 9999
      : selectedSize?.Stock ?? 1
    : product.TrackInventory && !product.ContinueSellingWhenOutOfStock
    ? product.Stock
    : 9999;

  const canPurchase = hasSizes
    ? availableSizes.length > 0
    : !product.TrackInventory || product.Stock > 0 || product.ContinueSellingWhenOutOfStock;

  useEffect(() => {
    if (typeof window !== "undefined" && (window as unknown as { fbq?: (...args: unknown[]) => void }).fbq) {
      (window as unknown as { fbq: (...args: unknown[]) => void }).fbq("track", "ViewContent", {
        content_ids: [String(product.Id)],
        content_name: product.Name,
        content_type: "product",
        value: currentPrice,
        currency: "EGP",
      });
    }
  }, [product.Id, product.Name, currentPrice]);

  function handleFindFit() {
    const h = parseInt(fitHeight, 10);
    const w = parseInt(fitWeight, 10);
    if (isNaN(h) || isNaN(w)) {
      setFitMsg({ text: "Enter both height and weight.", color: "text-danger" });
      return;
    }

    const withinRange = (val: number, min: number | null, max: number | null) =>
      (min == null || val >= min) && (max == null || val <= max);

    let chosen: ProductSize | undefined = availableSizes.find((s) => {
      const hasData =
        s.MinHeightCm != null || s.MaxHeightCm != null || s.MinWeightKg != null || s.MaxWeightKg != null;
      return hasData && withinRange(h, s.MinHeightCm, s.MaxHeightCm) && withinRange(w, s.MinWeightKg, s.MaxWeightKg);
    });
    let isApprox = false;

    if (!chosen && availableSizes.length > 0) {
      const rangeDist = (v: number, min: number | null, max: number | null) => {
        if (min != null && v < min) return min - v;
        if (max != null && v > max) return v - max;
        return 0;
      };
      const sorted = availableSizes
        .map((s, idx) => ({
          s,
          idx,
          dist: rangeDist(w, s.MinWeightKg, s.MaxWeightKg) + rangeDist(h, s.MinHeightCm, s.MaxHeightCm),
        }))
        .sort((a, b) => a.dist - b.dist || b.idx - a.idx);
      chosen = sorted[0]?.s;
      isApprox = true;
    }

    if (!chosen) {
      setFitMsg({ text: "No size data for this product.", color: "text-muted" });
      return;
    }

    setSelectedSizeId(chosen.Id);
    setFitMsg({
      text: isApprox
        ? `Closest size for your height and weight: ${chosen.SizeName}`
        : `Recommended size: ${chosen.SizeName}`,
      color: isApprox ? "text-warning" : "text-success",
    });
    setFitModal({ sizeName: chosen.SizeName, approximate: isApprox });
  }

  async function handleAddToCart(e: React.FormEvent) {
    e.preventDefault();
    if (hasSizes && !selectedSizeId) {
      alert("Please select a size.");
      return;
    }
    const ok = await addItemToCart(product.Id, quantity, selectedSizeId, product.Name);
    if (ok) {
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 4000);
    }
  }

  function handleBuyNow() {
    const params = new URLSearchParams({ productId: String(product.Id) });
    if (selectedSizeId) params.set("sizeId", String(selectedSizeId));
    router.push(`/cart/buy-now?${params.toString()}`);
  }

  const descriptionHtml = formatDescriptionToHtml(product.Description);

  return (
    <>
      <PageTracker pageType={PageViewType.Product} productId={product.Id} />

      <div
        className="product-details-container product-details"
        style={{ maxWidth: 600, margin: "0 auto", paddingBottom: "5rem" }}
      >
        {/* Image Carousel */}
        <div id="productCarousel" className="carousel slide position-relative">
          {images.length > 1 && (
            <div className="carousel-indicators" style={{ bottom: 20, marginBottom: 0 }}>
              {images.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveSlide(i)}
                  className={i === activeSlide ? "active" : ""}
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    backgroundColor: i === activeSlide ? "#333" : "#888",
                    border: "none",
                    margin: "0 5px",
                    opacity: i === activeSlide ? 1 : 0.5,
                  }}
                  aria-label={`Slide ${i + 1}`}
                />
              ))}
            </div>
          )}

          <div className="carousel-inner">
            {images.length > 0 ? (
              images.map((img, i) => (
                <div key={img.Id} className={`carousel-item ${i === activeSlide ? "active" : ""}`}>
                  <img
                    src={img.ImageUrl || "/favicon.png"}
                    className="d-block w-100 product-main-img"
                    alt={product.Name}
                    style={{ aspectRatio: "1/1", objectFit: "cover", cursor: "zoom-in" }}
                    onClick={() => {
                      setZoomScale(1);
                      setZoomOpen(true);
                    }}
                  />
                </div>
              ))
            ) : (
              <div className="carousel-item active">
                <div
                  className="bg-light d-flex align-items-center justify-content-center w-100"
                  style={{ aspectRatio: "1/1" }}
                >
                  <i className="bi bi-image display-1 text-muted"></i>
                </div>
              </div>
            )}
          </div>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setActiveSlide((activeSlide - 1 + images.length) % images.length)}
                className="btn btn-light btn-sm rounded-circle shadow-sm position-absolute top-50 start-0 translate-middle-y ms-2"
                style={{ zIndex: 10, width: 36, height: 36 }}
                aria-label="Previous image"
              >
                <i className="bi bi-chevron-left"></i>
              </button>
              <button
                type="button"
                onClick={() => setActiveSlide((activeSlide + 1) % images.length)}
                className="btn btn-light btn-sm rounded-circle shadow-sm position-absolute top-50 end-0 translate-middle-y me-2"
                style={{ zIndex: 10, width: 36, height: 36 }}
                aria-label="Next image"
              >
                <i className="bi bi-chevron-right"></i>
              </button>
            </>
          )}

          {images.length > 0 && (
            <button
              type="button"
              className="btn btn-dark btn-sm rounded-pill px-3 py-1 position-absolute"
              style={{ bottom: 16, right: 16, zIndex: 25, opacity: 0.85 }}
              onClick={() => {
                setZoomScale(1);
                setZoomOpen(true);
              }}
            >
              <i className="bi bi-arrows-fullscreen me-1"></i>
              <span>Tap to Zoom</span>
            </button>
          )}
        </div>

        {/* Lightbox Zoom Modal */}
        {zoomOpen && images[activeSlide]?.ImageUrl && (
          <div
            className="position-fixed top-0 start-0 w-100 h-100 d-flex flex-column bg-black bg-opacity-95"
            style={{ zIndex: 99999, background: "rgba(0,0,0,0.94)" }}
          >
            <div className="d-flex justify-content-between align-items-center p-3 text-white">
              <span>
                {activeSlide + 1} / {images.length}
              </span>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-light"
                  onClick={() => setZoomScale((s) => Math.min(3, s + 0.5))}
                >
                  <i className="bi bi-plus-lg"></i>
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-light"
                  onClick={() => setZoomScale((s) => Math.max(1, s - 0.5))}
                >
                  <i className="bi bi-dash-lg"></i>
                </button>
                <button type="button" className="btn btn-sm btn-light" onClick={() => setZoomOpen(false)}>
                  <i className="bi bi-x-lg"></i>
                </button>
              </div>
            </div>
            <div className="flex-grow-1 d-flex align-items-center justify-content-center overflow-auto p-3">
              <img
                src={images[activeSlide].ImageUrl!}
                alt={product.Name}
                style={{
                  maxHeight: "82vh",
                  maxWidth: "92vw",
                  objectFit: "contain",
                  transform: `scale(${zoomScale})`,
                  transition: "transform 0.2s ease",
                }}
              />
            </div>
          </div>
        )}

        {/* Product Info */}
        <div className="product-info-wrap" style={{ padding: "1.5rem 1rem" }}>
          <h1
            style={{
              fontWeight: 700,
              fontSize: "1.25rem",
              textTransform: "uppercase",
              marginBottom: "0.5rem",
              color: "#000",
            }}
          >
            {product.Name}
          </h1>

          {/* Pricing */}
          <div className="mb-3">
            <div className="d-flex align-items-baseline gap-2 flex-wrap">
              <span style={{ fontSize: "1.5rem", fontWeight: 800, color: "#000" }}>{currentPrice} L.E</span>
              {discountActive && (
                <>
                  <span className="text-muted text-decoration-line-through" style={{ fontSize: "1.1rem" }}>
                    {Math.round(basePrice)} L.E
                  </span>
                  <span
                    className="badge rounded-pill text-white"
                    style={{ background: "linear-gradient(135deg, #ff4757, #ff3742)" }}
                  >
                    Save -{Math.round(Number(product.DiscountPercentage))}%
                  </span>
                </>
              )}
            </div>
          </div>

          {product.HasFreeShipping && (
            <div className="alert alert-success d-flex align-items-center gap-2 py-2 px-3 mb-3 fw-bold" role="status">
              <i className="bi bi-truck fs-5"></i>
              <span>{t("freeShipping")}</span>
            </div>
          )}

          {descriptionHtml && (
            <div
              className="product-description mb-4"
              dir="auto"
              style={{
                fontSize: "0.95rem",
                lineHeight: 1.9,
                color: "#444",
                borderTop: "1px solid #eee",
                paddingTop: "1.25rem",
              }}
              dangerouslySetInnerHTML={{ __html: descriptionHtml }}
            />
          )}

          <form onSubmit={handleAddToCart}>
            {/* Size Selector */}
            {hasSizes && availableSizes.length > 0 ? (
              <div className="mb-4">
                <span
                  className="d-block mb-2"
                  style={{ fontWeight: 600, fontSize: "0.8rem", textTransform: "uppercase", color: "#000" }}
                >
                  {t("size")}
                </span>
                <div className="d-flex flex-wrap gap-2">
                  {availableSizes.map((size) => {
                    const active = selectedSizeId === size.Id;
                    return (
                      <button
                        key={size.Id}
                        type="button"
                        onClick={() => setSelectedSizeId(size.Id)}
                        style={{
                          minWidth: 64,
                          height: 44,
                          padding: "0 16px",
                          border: active ? "1px solid #000" : "1px solid #ddd",
                          background: active ? "#000" : "#fff",
                          color: active ? "#fff" : "#333",
                          fontWeight: 600,
                          fontSize: "0.85rem",
                          transition: "all 0.2s",
                        }}
                      >
                        {size.SizeName}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : hasSizes ? (
              <div className="alert alert-secondary py-2 small mb-4">
                All sizes for this product are currently out of stock.
              </div>
            ) : null}

            {/* Fit Guide */}
            {fitGuideAvailable && (
              <section className="border-top border-bottom py-3 mb-4">
                <div className="d-flex align-items-center justify-content-between gap-3 mb-3">
                  <div>
                    <h2 className="h6 mb-1 fw-bold">{t("findYourFit")}</h2>
                    <p className="small text-muted mb-0">{t("findYourFitSub")}</p>
                  </div>
                  <i className="bi bi-rulers fs-4"></i>
                </div>
                <div className="row g-2 align-items-end">
                  <div className="col-6">
                    <label className="form-label small fw-semibold mb-1">{t("heightCm")}</label>
                    <input
                      type="number"
                      min={80}
                      max={250}
                      className="form-control"
                      placeholder="e.g. 175"
                      value={fitHeight}
                      onChange={(e) => setFitHeight(e.target.value)}
                    />
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-semibold mb-1">{t("weightKg")}</label>
                    <input
                      type="number"
                      min={20}
                      max={350}
                      className="form-control"
                      placeholder="e.g. 70"
                      value={fitWeight}
                      onChange={(e) => setFitWeight(e.target.value)}
                    />
                  </div>
                  <div className="col-12 d-flex align-items-center gap-3 mt-2">
                    <button type="button" onClick={handleFindFit} className="btn btn-outline-dark btn-sm">
                      {t("findMySize")}
                    </button>
                    {fitMsg && <span className={`small fw-semibold ${fitMsg.color}`}>{fitMsg.text}</span>}
                  </div>
                </div>
              </section>
            )}

            {/* Quantity & Add to Cart */}
            <div className="d-flex gap-2 mb-3">
              <div
                className="d-flex align-items-center"
                style={{ border: "1px solid #eee", height: 50, width: 120 }}
              >
                <button
                  type="button"
                  className="bg-transparent border-0 h-100"
                  style={{ width: 40 }}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  -
                </button>
                <input
                  type="number"
                  className="border-0 text-center bg-transparent fw-semibold"
                  style={{ width: 40 }}
                  value={quantity}
                  readOnly
                />
                <button
                  type="button"
                  className="bg-transparent border-0 h-100"
                  style={{ width: 40 }}
                  onClick={() => setQuantity((q) => Math.min(quantityLimit, q + 1))}
                >
                  +
                </button>
              </div>

              <button
                type="submit"
                disabled={!canPurchase}
                style={{
                  flexGrow: 1,
                  background: addedSuccess ? "#198754" : "#000",
                  color: "#fff",
                  border: "none",
                  height: 50,
                  fontWeight: 600,
                  fontSize: "0.85rem",
                  textTransform: "uppercase",
                }}
              >
                {addedSuccess ? (
                  <>
                    <i className="bi bi-check2-circle me-1"></i> Added!
                  </>
                ) : (
                  t("addToCart")
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={handleBuyNow}
              disabled={!canPurchase}
              style={{
                width: "100%",
                background: "#fff",
                color: "#000",
                border: "1px solid #000",
                height: 50,
                fontWeight: 600,
                fontSize: "0.85rem",
                textTransform: "uppercase",
                marginBottom: "1.5rem",
              }}
            >
              {t("buyItNow")}
            </button>

            {addedSuccess && (
              <div className="alert alert-success d-flex align-items-center justify-content-between py-2 px-3 fw-bold rounded-3 mb-3">
                <span>
                  <i className="bi bi-check-circle-fill text-success me-2"></i>
                  Item added to cart successfully!
                </span>
                <Link href="/cart" className="btn btn-sm btn-dark text-white fw-bold">
                  {t("viewCart")}
                </Link>
              </div>
            )}
          </form>

          {/* Policies Accordion */}
          <section className="product-policy border-top pt-3">
            <div className="border-bottom py-2">
              <button
                type="button"
                onClick={() => setOpenPolicy(openPolicy === "returns" ? null : "returns")}
                className="w-100 bg-transparent border-0 d-flex justify-content-between align-items-center py-2 fw-semibold text-start"
              >
                <span>
                  <i className="bi bi-clipboard-check me-2"></i>Return &amp; Exchange Policy
                </span>
                <i className={`bi bi-chevron-${openPolicy === "returns" ? "up" : "down"}`}></i>
              </button>
              {openPolicy === "returns" && (
                <div className="small text-muted pb-2">
                  <ul className="ps-3 mb-2">
                    <li>
                      <strong>Inspection upon delivery:</strong> Examine the product and verify the size in the presence
                      of the delivery representative.
                    </li>
                    <li>
                      <strong>Manufacturing defects:</strong> Full refund or free exchange; we cover all shipping costs.
                    </li>
                    <li>
                      <strong>Size exchanges:</strong> Contact us within 48 hours of receiving the item.
                    </li>
                  </ul>
                </div>
              )}
            </div>
            <div className="border-bottom py-2">
              <button
                type="button"
                onClick={() => setOpenPolicy(openPolicy === "shipping" ? null : "shipping")}
                className="w-100 bg-transparent border-0 d-flex justify-content-between align-items-center py-2 fw-semibold text-start"
              >
                <span>
                  <i className="bi bi-box-seam me-2"></i>Shipping &amp; Payment Information
                </span>
                <i className={`bi bi-chevron-${openPolicy === "shipping" ? "up" : "down"}`}></i>
              </button>
              {openPolicy === "shipping" && (
                <div className="small text-muted pb-2">
                  <ul className="ps-3 mb-0">
                    <li>
                      <strong>Delivery time:</strong> Shipping takes 3 to 5 working days.
                    </li>
                    <li>
                      <strong>Payment methods:</strong> Cash on delivery or InstaPay.
                    </li>
                  </ul>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Fit Recommendation Popup */}
      {fitModal && (
        <>
          <div className="modal-backdrop fade show" onClick={() => setFitModal(null)} />
          <div className="modal d-block" tabIndex={-1}>
            <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: 420 }}>
              <div className="modal-content border-0 shadow-lg rounded-4 p-3 text-center">
                <h5 className="fw-bold mb-1">مقاسك المناسب / Recommended Fit</h5>
                <p className="text-muted small mb-3">
                  الطول: {fitHeight} سم | الوزن: {fitWeight} كجم
                </p>
                <div className="my-2 py-3 px-4 bg-light rounded-3 border">
                  <span className="text-muted d-block small text-uppercase fw-semibold">Recommended Size</span>
                  <span className="display-5 fw-bold text-dark d-block">{fitModal.sizeName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFitModal(null)}
                  className="btn btn-dark w-100 mt-3 fw-semibold"
                >
                  <i className="bi bi-check2 me-1"></i> اختر هذا المقاس واغلق
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
