"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

export function AdminShell({
  children,
  brandName,
}: {
  children: React.ReactNode;
  brandName: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("admin_theme");
    if (savedTheme === "dark") {
      setDark(true);
      document.documentElement.setAttribute("data-theme", "dark");
    }
  }, []);

  function toggleDark() {
    const next = !dark;
    setDark(next);
    localStorage.setItem("admin_theme", next ? "dark" : "light");
    document.documentElement.setAttribute("data-theme", next ? "dark" : "light");
  }

  async function handleLogout() {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    router.push("/login");
    router.refresh();
  }

  const initials = brandName
    .split(/[\s\-.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "AG";

  const navItems = [
    { section: "Overview" },
    { label: "Dashboard", href: "/admin", icon: "bi-speedometer2" },
    { label: "Analytics", href: "/admin/ProductAnalysis", icon: "bi-graph-up-arrow" },
    { label: "Traffic", href: "/admin/Traffic", icon: "bi-people" },
    { section: "Orders" },
    { label: "Open orders", href: "/admin/ManageOrders", icon: "bi-cart" },
    { label: "Order history", href: "/admin/FinishedOrders", icon: "bi-check2-circle" },
    { section: "Products" },
    { label: "All products", href: "/admin/ManageProducts", icon: "bi-box-seam" },
    { label: "Meta catalogue", href: "/admin/MetaCommerce", icon: "bi-meta" },
    { label: "Categories", href: "/admin/ManageCategories", icon: "bi-tags" },
    { section: "Customers & marketing" },
    { label: "Customers", href: "/admin/ManageUsers", icon: "bi-people" },
    { label: "Discounts", href: "/admin/ManageCoupons", icon: "bi-ticket-perforated" },
    { section: "Store setup" },
    { label: "Store settings", href: "/admin/SiteSettings", icon: "bi-gear" },
  ];

  const isActive = (href: string) => {
    if (!pathname) return false;
    const p = pathname.toLowerCase();
    const h = href.toLowerCase();
    if (h === "/admin") return p === "/admin" || p === "/admin/index";
    return p.startsWith(h);
  };

  return (
    <div
      className="d-flex w-100 po-admin"
      style={{
        minHeight: "100vh",
        background: dark ? "#1a1110" : "#F7E1E3",
        color: dark ? "#f1e3e0" : "#3A2620",
      }}
    >
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="modal-backdrop fade show d-md-none"
          style={{ zIndex: 1035 }}
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`d-flex flex-column flex-shrink-0 border-end ${
          mobileOpen ? "position-fixed top-0 bottom-0 start-0" : "d-none d-md-flex"
        }`}
        style={{
          width: collapsed ? 76 : 255,
          background: dark ? "#241816" : "#ffffff",
          borderColor: dark ? "#3b2a26" : "#EBCFCF",
          zIndex: 1040,
          transition: "width 0.2s ease",
        }}
      >
        <div className="p-3 border-bottom" style={{ borderColor: dark ? "#3b2a26" : "#EBCFCF" }}>
          <div className="d-flex align-items-center gap-2">
            <span
              className="d-inline-flex align-items-center justify-content-center fw-bold text-white rounded-3 flex-shrink-0"
              style={{ width: 38, height: 38, background: "#8A5236", fontSize: "0.9rem", fontFamily: "'Cormorant Garamond', serif" }}
            >
              {initials}
            </span>
            {!collapsed && (
              <div className="overflow-hidden">
                <div className="text-truncate" style={{ fontSize: "1.25rem", fontFamily: "'Cormorant Garamond', serif", fontWeight: 600, color: "#8A5236", letterSpacing: 1 }}>
                  {brandName}
                </div>
                <small className="text-muted text-uppercase" style={{ fontSize: "0.65rem", letterSpacing: "0.08em" }}>
                  Store Admin
                </small>
              </div>
            )}
          </div>
        </div>

        <div className="flex-grow-1 overflow-auto py-2 px-2">
          {navItems.map((item, idx) => {
            if ("section" in item) {
              if (collapsed) return <hr key={idx} className="my-2 opacity-25" />;
              return (
                <div
                  key={idx}
                  className="text-muted text-uppercase fw-bold px-2 pt-3 pb-1"
                  style={{ fontSize: "0.66rem", letterSpacing: "0.09em" }}
                >
                  {item.section}
                </div>
              );
            }
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`po-admin-nav-link d-flex align-items-center gap-2 text-decoration-none px-3 py-2 mb-1 fw-medium ${
                  active
                    ? "active"
                    : dark
                    ? "text-light opacity-75"
                    : "text-secondary"
                }`}
                style={{ fontSize: "0.9rem", borderRadius: 999 }}
                title={collapsed ? item.label : undefined}
              >
                <i className={`bi ${item.icon}`} style={{ width: 20, textAlign: "center" }}></i>
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </div>

        <div className="p-3 border-top" style={{ borderColor: dark ? "#3b2a26" : "#EBCFCF" }}>
          <Link href="/" className="btn btn-dark btn-sm w-100 d-flex align-items-center justify-content-center gap-1">
            <i className="bi bi-box-arrow-up-right"></i>
            {!collapsed && <span>View storefront</span>}
          </Link>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-grow-1 d-flex flex-column min-w-0">
        <header
          className="d-flex align-items-center justify-content-between px-4 border-bottom"
          style={{
            height: 64,
            background: dark ? "#241816" : "#ffffff",
            borderColor: dark ? "#3b2a26" : "#EBCFCF",
          }}
        >
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-md-none"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              <i className="bi bi-list"></i>
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-none d-md-inline-block"
              onClick={() => setCollapsed(!collapsed)}
              title="Toggle sidebar"
            >
              <i className="bi bi-list"></i>
            </button>
          </div>

          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              onClick={toggleDark}
              className="btn btn-sm btn-outline-secondary"
              title="Toggle dark mode"
            >
              <i className={`bi ${dark ? "bi-sun" : "bi-moon-stars"}`}></i>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="btn btn-sm btn-outline-danger"
              title="Log out"
            >
              <i className="bi bi-box-arrow-right me-1"></i>Logout
            </button>
          </div>
        </header>

        <div className="container-fluid p-4" style={{ maxWidth: 1600 }}>
          {children}
        </div>
      </div>
    </div>
  );
}
