"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { CartItem } from "@/types";
import { translations, type Locale } from "@/lib/i18n";

interface StoreContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  t: (key: string) => string;
  cartItems: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartFreeShipping: boolean;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
  refreshCart: () => Promise<void>;
  addItemToCart: (productId: number, quantity?: number, productSizeId?: number | null, productName?: string) => Promise<boolean>;
  removeCartItem: (itemId: number) => Promise<void>;
  updateCartQty: (itemId: number, change: number) => Promise<void>;
  toastMessage: string | null;
  dismissToast: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartCount, setCartCount] = useState(0);
  const [cartSubtotal, setCartSubtotal] = useState(0);
  const [cartFreeShipping, setCartFreeShipping] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? (localStorage.getItem("agha_lang") as Locale | null) : null;
    if (saved === "ar" || saved === "en") {
      setLocaleState(saved);
      document.documentElement.lang = saved;
      document.documentElement.dir = saved === "ar" ? "rtl" : "ltr";
    }
  }, []);

  const setLocale = useCallback((loc: Locale) => {
    setLocaleState(loc);
    if (typeof window !== "undefined") {
      localStorage.setItem("agha_lang", loc);
      document.documentElement.lang = loc;
      document.documentElement.dir = loc === "ar" ? "rtl" : "ltr";
    }
  }, []);

  const t = useCallback(
    (key: string) => translations[locale]?.[key] || translations.en[key] || key,
    [locale]
  );

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setCartItems(data.items || []);
      setCartCount(data.totalCount || 0);
      setCartSubtotal(data.subtotal || 0);
      setCartFreeShipping(Boolean(data.freeShipping));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  const addItemToCart = useCallback(
    async (productId: number, quantity = 1, productSizeId?: number | null, productName?: string) => {
      try {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "add",
            productId,
            quantity,
            productSizeId: productSizeId || null,
          }),
        });
        const data = await res.json();
        if (data.success) {
          if (typeof window !== "undefined" && (window as unknown as { fbq?: (...args: unknown[]) => void }).fbq) {
            (window as unknown as { fbq: (...args: unknown[]) => void }).fbq("track", "AddToCart", {
              content_ids: [String(productId)],
              content_name: productName || "",
              content_type: "product",
              value: 0,
              currency: "EGP",
            });
          }
          await refreshCart();
          showToast(data.message || "Item added to cart successfully!");
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [refreshCart, showToast]
  );

  const removeCartItem = useCallback(
    async (itemId: number) => {
      await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "remove", id: itemId }),
      });
      await refreshCart();
    },
    [refreshCart]
  );

  const updateCartQty = useCallback(
    async (itemId: number, change: number) => {
      await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "updateQty", id: itemId, change }),
      });
      await refreshCart();
    },
    [refreshCart]
  );

  return (
    <StoreContext.Provider
      value={{
        locale,
        setLocale,
        t,
        cartItems,
        cartCount,
        cartSubtotal,
        cartFreeShipping,
        cartOpen,
        setCartOpen,
        mobileNavOpen,
        setMobileNavOpen,
        refreshCart,
        addItemToCart,
        removeCartItem,
        updateCartQty,
        toastMessage,
        dismissToast: () => setToastMessage(null),
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
