"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import type { Product, Category } from "@/types";
import { isDiscountActive, getEffectivePrice, PageViewType } from "@/types";
import { FreeShippingBadge, PageTracker } from "@/components/SharedWidgets";
import { useStore } from "@/components/StoreProvider";

function CountdownTimer({ expiry }: { expiry: Date | string }) {
  const [parts, setParts] = useState<{ d: string; h: string; m: string; s: string } | null>(null);

  useEffect(() => {
    const end = new Date(expiry).getTime();
    if (isNaN(end)) return;
    const tick = () => {
      const diff = end - Date.now();
      if (diff <= 0) {
        setParts(null);
        return;
      }
      setParts({
        d: String(Math.floor(diff / 86400000)).padStart(2, "0"),
        h: String(Math.floor((diff % 86400000) / 3600000)).padStart(2, "0"),
        m: String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0"),
        s: String(Math.floor((diff % 60000) / 1000)).padStart(2, "0"),
      });
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [expiry]);

  if (!parts) return null;

  return (
    <div className="shop-timer-wrap mt-1" style={{ fontSize: "0.75rem", color: "#666", fontWeight: 600 }}>
      <span>Offer ends in: </span>
      <span
        style={{
          display: "inline-flex",
          gap: "0.25rem",
          background: "#f8f9fa",
          padding: "0.15rem 0.5rem",
          borderRadius: 10,
          border: "1px solid #e9ecef",
        }}
      >
        <span>{parts.d}d</span>
        <span>{parts.h}h</span>
        <span>{parts.m}m</span>
        <span className="text-danger">{parts.s}s</span>
      </span>
    </div>
  );
}

export function ShopClient({
  products,
  categories,
  initialCategoryId,
  initialSearch,
}: {
  products: Product[];
  categories: Category[];
  initialCategoryId?: number | null;
  initialSearch?: string;
}) {
  const { t } = useStore();
  const [selectedCat, setSelectedCat] = useState<number | null>(initialCategoryId || null);
  const [search, setSearch] = useState(initialSearch || "");

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (selectedCat && p.CategoryId !== selectedCat) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!p.Name.toLowerCase().includes(q) && !(p.Description || "").toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [products, selectedCat, search]);

  return (
    <>
      <PageTracker pageType={PageViewType.Shop} />

      <div className="hero">
        <div className="container">
          <div className="row justify-content-between align-items-center">
            <div className="col-lg-5">
              <div className="intro-excerpt">
                <h1>{t("shop")}</h1>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="untree_co-section product-section before-footer-section">
        <div className="container">
          {/* Filters */}
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCat(null)}
                className={`btn btn-sm ${selectedCat === null ? "btn-dark" : "btn-outline-dark"}`}
              >
                {t("allCategories")}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.Id}
                  type="button"
                  onClick={() => setSelectedCat(cat.Id)}
                  className={`btn btn-sm ${selectedCat === cat.Id ? "btn-dark" : "btn-outline-dark"}`}
                >
                  {cat.Name}
                </button>
              ))}
            </div>
            <div style={{ minWidth: 240 }}>
              <input
                type="search"
                className="form-control form-control-sm"
                placeholder={t("searchProducts")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {/* Grid */}
          <div className="row">
            {filtered.map((product) => {
              const mainImage = product.Images[0]?.ImageUrl;
              const minPrice = Number(product.BasePrice ?? 0);
              const discountActive = isDiscountActive(product.DiscountPercentage, product.DiscountExpiryDate);
              const discountedPrice = Math.round(getEffectivePrice(product));

              return (
                <div key={product.Id} className="col-6 col-md-4 col-lg-3 mb-5">
                  <div className="product-item">
                    <Link href={`/shop/${product.Id}`} className="text-decoration-none d-block">
                      <div
                        className="product-thumbnail-wrap position-relative"
                        style={{ overflow: "hidden", aspectRatio: "1/1" }}
                      >
                        {mainImage ? (
                          <img
                            src={mainImage}
                            alt={product.Name}
                            loading="lazy"
                            className="img-fluid product-thumbnail w-100 h-100"
                            style={{ objectFit: "cover" }}
                          />
                        ) : (
                          <div className="w-100 h-100 bg-light d-flex align-items-center justify-content-center">
                            <i className="bi bi-image fs-1 text-muted"></i>
                          </div>
                        )}
                        {product.HasFreeShipping && (
                          <span className="position-absolute" style={{ bottom: 8, left: 8 }}>
                            <FreeShippingBadge />
                          </span>
                        )}
                        {discountActive && (
                          <span
                            style={{
                              position: "absolute",
                              top: 10,
                              left: 10,
                              background: "linear-gradient(135deg, #ff4757, #ff3742)",
                              color: "#fff",
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              padding: "0.2rem 0.55rem",
                              borderRadius: 20,
                              zIndex: 2,
                            }}
                          >
                            -{Math.round(Number(product.DiscountPercentage))}%
                          </span>
                        )}
                      </div>
                      <h3 className="product-title mt-3 shop-item-title">{product.Name}</h3>
                      {discountActive ? (
                        <>
                          <div className="d-flex flex-wrap align-items-baseline gap-2 mt-2">
                            <strong className="text-dark fw-extrabold">{discountedPrice} L.E</strong>
                            <span className="text-muted text-decoration-line-through small">
                              {Math.round(minPrice)} L.E
                            </span>
                          </div>
                          {product.DiscountExpiryDate && <CountdownTimer expiry={product.DiscountExpiryDate} />}
                        </>
                      ) : (
                        <strong className="product-price text-primary shop-item-price">
                          {Math.round(minPrice)} L.E
                        </strong>
                      )}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {filtered.length === 0 && (
            <div className="text-center py-5 text-muted">
              <i className="bi bi-search display-5 d-block mb-3"></i>
              <h4>{t("noProductsFound")}</h4>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
