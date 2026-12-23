"use client";

import React, { useEffect } from "react";
import type { PageViewType } from "@/types";

export function FreeShippingBadge() {
  return (
    <span
      className="badge bg-success d-inline-flex align-items-center gap-1 free-shipping-badge"
      style={{ fontSize: ".75rem", fontWeight: 700 }}
    >
      <i className="bi bi-truck"></i>Free Shipping · شحن مجاني
    </span>
  );
}

export function PageTracker({ pageType, productId }: { pageType: PageViewType; productId?: number }) {
  useEffect(() => {
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pageType,
        productId: productId || null,
        referrer: typeof document !== "undefined" ? document.referrer : null,
      }),
    }).catch(() => {});
  }, [pageType, productId]);

  return null;
}
