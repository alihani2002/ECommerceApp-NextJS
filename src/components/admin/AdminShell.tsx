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

  const initials =
    brandName
      .split(/[\s\-.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("") || "PO";

  const navItems = [
    { section: "Overview" },
    { label: "Dashboard", href: "/admin", icon: "bi-grid-1x2" },
    { label: "Analytics", href: "/admin/ProductAnalysis", icon: "bi-graph-up-arrow" },
    { label: "Traffic", href: "/admin/Traffic", icon: "bi-activity" },
    { section: "Sales & Orders" },
    { label: "Open Orders", href: "/admin/ManageOrders", icon: "bi-bag-heart" },
    { label: "Order History", href: "/admin/FinishedOrders", icon: "bi-check2-circle" },
    { section: "Catalog" },
    { label: "All Products", href: "/admin/ManageProducts", icon: "bi-watch" },
    { label: "Add Product", href: "/admin/CreateProduct", icon: "bi-plus-circle" },
    { label: "Categories", href: "/admin/ManageCategories", icon: "bi-tags" },
    { section: "Growth" },
    { label: "Customers", href: "/admin/ManageUsers", icon: "bi-people" },
    { label: "Discounts", href: "/admin/ManageCoupons", icon: "bi-ticket-perforated" },
    { label: "Meta Catalogue", href: "/admin/MetaCommerce", icon: "bi-meta" },
    { section: "Configuration" },
    { label: "Store Settings", href: "/admin/SiteSettings", icon: "bi-sliders" },
  ];

  const isActive = (href: string) => {
    if (!pathname) return false;
    const p = pathname.toLowerCase();
    const h = href.toLowerCase();
    if (h === "/admin") return p === "/admin" || p === "/admin/index";
    return p.startsWith(h);
  };

  const currentPageTitle =
    navItems.find((item) => "href" in item && isActive(item.href!))?.label || "Dashboard";

  return (
    <div className="d-flex w-100 po-admin" style={{ minHeight: "100vh" }}>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="modal-backdrop fade show d-lg-none"
          style={{ zIndex: 1035 }}
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`po-admin-sidebar d-flex flex-column flex-shrink-0 ${
          mobileOpen ? "position-fixed top-0 bottom-0 start-0" : "d-none d-lg-flex sticky-top"
        }`}
        style={{
          width: collapsed ? 82 : 265,
          height: "100vh",
          zIndex: 1040,
          transition: "width 0.25s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div className="p-3 d-flex align-items-center justify-content-between border-bottom" style={{ borderColor: dark ? "#3D242E" : "#F3CBD6", height: 70 }}>
          <Link href="/admin" className="d-flex align-items-center gap-2 text-decoration-none overflow-hidden">
            <span
              className="d-inline-flex align-items-center justify-content-center fw-bold text-white rounded-4 flex-shrink-0 shadow-sm"
              style={{
                width: 40,
                height: 40,
                background: "linear-gradient(135deg, #C84B70, #E87A9A)",
                fontSize: "1rem",
                fontFamily: "'Cormorant Garamond', serif",
              }}
            >
              {initials}
            </span>
            {!collapsed && (
              <div className="overflow-hidden">
                <div
                  className="text-truncate"
                  style={{
                    fontSize: "1.3rem",
                    fontFamily: "'Cormorant Garamond', serif",
                    fontWeight: 700,
                    color: dark ? "#FAD4DC" : "#7A233E",
                    lineHeight: 1.1,
                  }}
                >
                  {brandName}
                </div>
                <small className="text-muted text-uppercase fw-semibold" style={{ fontSize: "0.62rem", letterSpacing: "0.1em" }}>
                  Admin Studio
                </small>
              </div>
            )}
          </Link>
          {mobileOpen && (
            <button type="button" className="btn btn-sm btn-outline-secondary d-lg-none" onClick={() => setMobileOpen(false)}>
              <i className="bi bi-x-lg"></i>
            </button>
          )}
        </div>

        <div className="flex-grow-1 overflow-auto py-3 px-2">
          {navItems.map((item, idx) => {
            if ("section" in item) {
              if (collapsed) return <hr key={idx} className="my-2 opacity-25" />;
              return (
                <div
                  key={idx}
                  className="text-muted text-uppercase fw-bold px-3 pt-3 pb-1"
                  style={{ fontSize: "0.65rem", letterSpacing: "0.1em" }}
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
                className={`po-admin-nav-link d-flex align-items-center gap-3 text-decoration-none px-3 py-2 mb-1 fw-medium ${
                  active ? "active" : dark ? "text-light opacity-75" : "text-secondary"
                }`}
                style={{ fontSize: "0.9rem" }}
                title={collapsed ? item.label : undefined}
              >
                <i className={`bi ${item.icon} fs-6`} style={{ width: 20, textAlign: "center" }}></i>
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </div>

        <div className="p-3 border-top" style={{ borderColor: dark ? "#3D242E" : "#F3CBD6" }}>
          <Link href="/" className="btn btn-primary btn-sm w-100 d-flex align-items-center justify-content-center gap-2 py-2">
            <i className="bi bi-shop"></i>
            {!collapsed && <span>Open Storefront</span>}
          </Link>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-grow-1 d-flex flex-column min-w-0">
        <header
          className="po-admin-header sticky-top d-flex align-items-center justify-content-between px-3 px-md-4"
          style={{ height: 70, zIndex: 1020 }}
        >
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-lg-none"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Open menu"
            >
              <i className="bi bi-list fs-5"></i>
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-none d-lg-inline-flex align-items-center justify-content-center"
              style={{ width: 38, height: 38 }}
              onClick={() => setCollapsed(!collapsed)}
              title="Toggle sidebar"
            >
              <i className={`bi ${collapsed ? "bi-layout-sidebar-inset" : "bi-layout-sidebar"}`}></i>
            </button>
            <div>
              <h5 className="mb-0" style={{ fontSize: "1.25rem", lineHeight: 1.1 }}>{currentPageTitle}</h5>
              <small className="text-muted d-none d-sm-inline" style={{ fontSize: "0.75rem" }}>
                {brandName} Management Portal
              </small>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            <Link href="/admin/CreateProduct" className="btn btn-primary btn-sm d-none d-sm-inline-flex align-items-center gap-1 px-3">
              <i className="bi bi-plus-lg"></i> New Watch
            </Link>
            <button
              type="button"
              onClick={toggleDark}
              className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center justify-content-center"
              style={{ width: 38, height: 38 }}
              title="Toggle dark mode"
            >
              <i className={`bi ${dark ? "bi-sun" : "bi-moon-stars"}`}></i>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="btn btn-sm btn-outline-danger px-3"
              title="Log out"
            >
              <i className="bi bi-box-arrow-right me-1"></i>
              <span className="d-none d-sm-inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="container-fluid p-3 p-md-4 flex-grow-1" style={{ maxWidth: 1520, background: "transparent" }}>
          {children}
        </main>
      </div>
    </div>
  );
}
