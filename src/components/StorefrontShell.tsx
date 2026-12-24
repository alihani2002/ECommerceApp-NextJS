"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "./StoreProvider";
import type { SiteSettings } from "@/types";
import { getEffectivePrice } from "@/types";
import { FreeShippingBadge } from "./SharedWidgets";
import { normalizeWhatsAppDigits } from "@/lib/i18n";
import type { SessionPayload } from "@/lib/auth";

export function StorefrontShell({
  children,
  settings,
  session,
  offer,
}: {
  children: React.ReactNode;
  settings: SiteSettings;
  session: SessionPayload | null;
  offer: { DiscountPercentage: number; DiscountExpiryDate: Date | string | null } | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isAdminRoute = pathname?.toLowerCase().startsWith("/admin");

  const {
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
    removeCartItem,
    toastMessage,
    dismissToast,
  } = useStore();

  const [countdown, setCountdown] = useState<string>("");

  useEffect(() => {
    if (!offer?.DiscountExpiryDate) return;
    const endMs = new Date(offer.DiscountExpiryDate).getTime();
    if (isNaN(endMs)) return;

    const tick = () => {
      const diff = endMs - Date.now();
      if (diff <= 0) {
        setCountdown("");
        return;
      }
      const days = Math.floor(diff / 86400000);
      const h = String(Math.floor((diff % 86400000) / 3600000)).padStart(2, "0");
      const m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0");
      const s = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");
      setCountdown(`${days > 0 ? `${days}d ` : ""}${h}:${m}:${s}`);
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [offer]);

  // Close mobile nav & cart drawer when route changes
  useEffect(() => {
    setMobileNavOpen(false);
    setCartOpen(false);
  }, [pathname, setMobileNavOpen, setCartOpen]);

  if (isAdminRoute) {
    return <>{children}</>;
  }

  const isHomePage = pathname === "/";
  const navbarClass = isHomePage ? "home-navbar" : "default-navbar";
  const isAdminUser = Boolean(session?.roles?.some((r) => r.toLowerCase() === "admin"));
  const waDigits = normalizeWhatsAppDigits(settings.WhatsAppNumber, settings.PhoneNumber);
  const whatsappUrl = `https://wa.me/${waDigits}`;
  const address = settings.Address?.trim() || "Al-Menofia";
  const phone = settings.PhoneNumber?.trim() || "01098258326 - 01095912877";
  const email = settings.ContactEmail?.trim() || "AGHAEG96@GMAIL.COM";

  async function handleLogout() {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    router.refresh();
  }

  return (
    <>
      {/* Offer Bar */}
      {offer && offer.DiscountPercentage > 0 && (
        <div className="offer-bar" role="status">
          <span className="offer-bar__text">
            <i className="bi bi-tag-fill"></i> SALE · UP TO {Math.round(offer.DiscountPercentage)}% OFF
          </span>
          {countdown && (
            <span className="offer-bar__timer">
              ENDS IN <b>{countdown}</b>
            </span>
          )}
        </div>
      )}

      {/* Announcement Bar */}
      <div className="matrix-announcement" role="status">
        <div className="matrix-announcement__track">
          <span>{t("announcement1")}</span>
          <span>{t("announcement2")}</span>
        </div>
      </div>

      {/* Main Navbar */}
      <nav
        className={`custom-navbar navbar navbar-expand-lg ${navbarClass}`}
        aria-label={`${settings.BrandName} navigation bar`}
      >
        <div className="container po-nav-container">
          {/* Left: Mobile Toggler + Brand on Desktop */}
          <div className="po-nav-left">
            <button
              className="po-nav-icon-btn d-lg-none"
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Toggle navigation"
            >
              <i className="bi bi-list fs-5"></i>
            </button>

            <Link className="navbar-brand-centered d-none d-lg-inline-flex" href="/">
              {settings.LogoUrl ? (
                <>
                  <img src={settings.LogoUrl} alt="" className="site-nav-logo" />
                  <span className="site-nav-brand-text">{settings.BrandName}</span>
                </>
              ) : (
                settings.BrandName
              )}
            </Link>
          </div>

          {/* Center Brand on Mobile */}
          <Link className="navbar-brand-centered po-nav-brand-center-mobile d-lg-none" href="/">
            {settings.LogoUrl ? (
              <>
                <img src={settings.LogoUrl} alt="" className="site-nav-logo" />
                <span className="site-nav-brand-text">{settings.BrandName}</span>
              </>
            ) : (
              settings.BrandName
            )}
          </Link>

          {/* Center Desktop Navigation */}
          <div className="collapse navbar-collapse d-none d-lg-flex justify-content-center" id="navbarsAttiika">
            <ul className="navbar-nav align-items-center gap-1">
              <li className="nav-item">
                <Link className={`nav-link ${pathname === "/" ? "active" : ""}`} href="/">
                  {t("home")}
                </Link>
              </li>
              <li className="nav-item">
                <Link className={`nav-link ${pathname?.startsWith("/shop") ? "active" : ""}`} href="/shop">
                  {t("shop")}
                </Link>
              </li>
              <li className="nav-item">
                <Link className={`nav-link ${pathname === "/orders" || pathname === "/orders/guest" ? "active" : ""}`} href={session ? "/orders" : "/orders/guest"}>
                  {t("orders")}
                </Link>
              </li>
              <li className="nav-item">
                <Link className={`nav-link ${pathname === "/orders/track" ? "active" : ""}`} href="/orders/track">
                  <i className="bi bi-truck me-1"></i>
                  {t("trackOrder")}
                </Link>
              </li>
              {isAdminUser && (
                <li className="nav-item">
                  <Link className="nav-link fw-bold" style={{ color: "#C84B70" }} href="/admin">
                    <i className="bi bi-speedometer2 me-1"></i>
                    {t("dashboard")}
                  </Link>
                </li>
              )}
              {session ? (
                <li className="nav-item">
                  <button type="button" onClick={handleLogout} className="nav-link nav-logout-btn bg-transparent border-0">
                    {t("logout")}
                  </button>
                </li>
              ) : (
                <li className="nav-item">
                  <Link className={`nav-link ${pathname === "/login" ? "active" : ""}`} href="/login">
                    {t("login")}
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* Right Icons (Language switcher + Cart Bag) */}
          <div className="po-nav-right">
            <button
              type="button"
              onClick={() => setLocale(locale === "en" ? "ar" : "en")}
              className="btn btn-sm btn-outline-secondary px-3 py-1 fw-semibold"
              style={{ fontSize: "0.78rem", height: 38 }}
              title="Switch Language / تغيير اللغة"
            >
              {locale === "en" ? "عربي" : "EN"}
            </button>
            <button
              type="button"
              className="po-nav-icon-btn po-cart-btn position-relative"
              onClick={() => setCartOpen(true)}
              title="Shopping Cart"
              aria-label="Shopping Cart"
            >
              <i className="bi bi-bag"></i>
              {cartCount > 0 && (
                <span
                  className="position-absolute top-0 start-100 translate-middle badge rounded-pill po-cart-badge"
                  style={{ fontSize: "0.65rem" }}
                >
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="modal-backdrop fade show"
          style={{ zIndex: 1040 }}
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <div
        className={`offcanvas offcanvas-start mobile-nav-sidebar ${mobileNavOpen ? "show" : ""}`}
        style={{ visibility: mobileNavOpen ? "visible" : "hidden", zIndex: 1045 }}
        tabIndex={-1}
      >
        <div className="offcanvas-header mobile-sidebar-header">
          <Link href="/" className="mobile-sidebar-brand text-decoration-none">
            {settings.LogoUrl && <img src={settings.LogoUrl} alt="" className="mobile-sidebar-logo" />}
            <span className="mobile-sidebar-brand-text">{settings.BrandName}</span>
          </Link>
          <button
            type="button"
            className="btn-close mobile-sidebar-close"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close"
          ></button>
        </div>
        <div className="offcanvas-body mobile-sidebar-body p-0">
          <div className="mobile-sidebar-nav">
            <ul className="mobile-nav-list">
              <li className="mobile-nav-item">
                <Link className="mobile-nav-link" href="/">
                  <span className="mobile-nav-link-content">
                    <i className="bi bi-house-door mobile-nav-icon"></i>
                    <span className="mobile-nav-title">{t("home")}</span>
                  </span>
                  <i className="bi bi-chevron-right mobile-nav-arrow"></i>
                </Link>
              </li>
              <li className="mobile-nav-item">
                <Link className="mobile-nav-link" href="/shop">
                  <span className="mobile-nav-link-content">
                    <i className="bi bi-grid mobile-nav-icon"></i>
                    <span className="mobile-nav-title">{t("shop")}</span>
                  </span>
                  <i className="bi bi-chevron-right mobile-nav-arrow"></i>
                </Link>
              </li>
              <li className="mobile-nav-item">
                <Link className="mobile-nav-link" href={session ? "/orders" : "/orders/guest"}>
                  <span className="mobile-nav-link-content">
                    <i className="bi bi-bag-check mobile-nav-icon"></i>
                    <span className="mobile-nav-title">{t("orders")}</span>
                  </span>
                  <i className="bi bi-chevron-right mobile-nav-arrow"></i>
                </Link>
              </li>
              <li className="mobile-nav-item">
                <Link className="mobile-nav-link" href="/orders/track">
                  <span className="mobile-nav-link-content">
                    <i className="bi bi-truck mobile-nav-icon"></i>
                    <span className="mobile-nav-title">{t("trackOrder")}</span>
                  </span>
                  <i className="bi bi-chevron-right mobile-nav-arrow"></i>
                </Link>
              </li>
              {isAdminUser && (
                <li className="mobile-nav-item">
                  <Link className="mobile-nav-link admin-link" href="/admin">
                    <span className="mobile-nav-link-content">
                      <i className="bi bi-speedometer2 mobile-nav-icon text-warning"></i>
                      <span className="mobile-nav-title text-warning">{t("dashboard")}</span>
                    </span>
                    <i className="bi bi-chevron-right mobile-nav-arrow"></i>
                  </Link>
                </li>
              )}
              {session ? (
                <li className="mobile-nav-item">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mobile-nav-link logout-btn w-100 text-start border-0 bg-transparent"
                  >
                    <span className="mobile-nav-link-content">
                      <i className="bi bi-box-arrow-right mobile-nav-icon text-danger"></i>
                      <span className="mobile-nav-title text-danger">{t("logout")}</span>
                    </span>
                  </button>
                </li>
              ) : (
                <li className="mobile-nav-item">
                  <Link className="mobile-nav-link" href="/login">
                    <span className="mobile-nav-link-content">
                      <i className="bi bi-person mobile-nav-icon"></i>
                      <span className="mobile-nav-title">{t("login")}</span>
                    </span>
                    <i className="bi bi-chevron-right mobile-nav-arrow"></i>
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* Contact Us Section */}
          <div className="mobile-sidebar-contact">
            <div className="contact-header">
              <span className="contact-header-badge"></span>
              <span className="contact-title">{t("contactUs")}</span>
            </div>
            <div className="contact-items">
              <div className="contact-item">
                <div className="contact-icon">
                  <i className="bi bi-geo-alt-fill"></i>
                </div>
                <div className="contact-info">
                  <span className="contact-label">{t("location")}</span>
                  <span className="contact-val">{address}</span>
                </div>
              </div>
              <div className="contact-item">
                <div className="contact-icon">
                  <i className="bi bi-telephone-fill"></i>
                </div>
                <div className="contact-info">
                  <span className="contact-label">{t("phoneNumbers")}</span>
                  <div className="contact-val">{phone}</div>
                </div>
              </div>
              <div className="contact-item">
                <div className="contact-icon">
                  <i className="bi bi-envelope-fill"></i>
                </div>
                <div className="contact-info">
                  <span className="contact-label">{t("email")}</span>
                  <a href={`mailto:${email}`} className="contact-val contact-link text-break">
                    {email}
                  </a>
                </div>
              </div>
            </div>

            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn-sidebar-whatsapp">
              <i className="bi bi-whatsapp"></i>
              <span>{t("chatOnWhatsApp")}</span>
            </a>

            <div className="mobile-sidebar-social">
              {settings.InstagramUrl && (
                <a href={settings.InstagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                  <i className="fa-brands fa-instagram"></i>
                </a>
              )}
              {settings.FacebookUrl && (
                <a href={settings.FacebookUrl} target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                  <i className="fa-brands fa-facebook-f"></i>
                </a>
              )}
              {settings.TikTokUrl && (
                <a href={settings.TikTokUrl} target="_blank" rel="noopener noreferrer" aria-label="TikTok">
                  <i className="fa-brands fa-tiktok"></i>
                </a>
              )}
              {settings.XUrl && (
                <a href={settings.XUrl} target="_blank" rel="noopener noreferrer" aria-label="X">
                  <i className="fa-brands fa-x-twitter"></i>
                </a>
              )}
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
                <i className="fa-brands fa-whatsapp"></i>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main role="main">{children}</main>

      {/* Footer */}
      <footer className="footer-section py-4 border-top">
        <div className="container relative">
          <div className="row g-4 mb-3 align-items-start justify-content-between">
            <div className="col-lg-6 col-md-7">
              <div className="mb-2 footer-logo-wrap">
                <Link href="/" className="footer-logo text-decoration-none">
                  {settings.LogoUrl ? (
                    <>
                      <img src={settings.LogoUrl} alt="" height={38} style={{ height: 38, width: "auto" }} />
                      <span className="site-footer-brand-text fw-bold ms-1">{settings.BrandName}</span>
                    </>
                  ) : (
                    <span className="fw-bold fs-5 text-dark">{settings.BrandName}</span>
                  )}
                </Link>
              </div>
              <p className="mb-2 small text-muted">{settings.Description || settings.Tagline}</p>

              <ul className="list-unstyled custom-social d-flex gap-2 mb-0">
                {settings.InstagramUrl && (
                  <li>
                    <a href={settings.InstagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                      <span className="fa fa-brands fa-instagram"></span>
                    </a>
                  </li>
                )}
                {settings.FacebookUrl && (
                  <li>
                    <a href={settings.FacebookUrl} target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                      <span className="fa fa-brands fa-facebook-f"></span>
                    </a>
                  </li>
                )}
                {settings.TikTokUrl && (
                  <li>
                    <a href={settings.TikTokUrl} target="_blank" rel="noopener noreferrer" aria-label="TikTok">
                      <span className="fa fa-brands fa-tiktok"></span>
                    </a>
                  </li>
                )}
                {settings.XUrl && (
                  <li>
                    <a href={settings.XUrl} target="_blank" rel="noopener noreferrer" aria-label="X">
                      <span className="fa fa-brands fa-x-twitter"></span>
                    </a>
                  </li>
                )}
                <li>
                  <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
                    <span className="fa fa-brands fa-whatsapp"></span>
                  </a>
                </li>
              </ul>
            </div>

            <div className="col-lg-5 col-md-5">
              <h6 className="fw-bold mb-2 text-uppercase small text-dark">{t("quickLinks")}</h6>
              <div className="row links-wrap g-1">
                <div className="col-6">
                  <ul className="list-unstyled small mb-0">
                    <li className="mb-1">
                      <Link href="/" className="text-decoration-none text-muted">
                        {t("home")}
                      </Link>
                    </li>
                    <li className="mb-1">
                      <Link href="/shop" className="text-decoration-none text-muted">
                        {t("shop")}
                      </Link>
                    </li>
                    <li className="mb-1">
                      <Link href="/cart" className="text-decoration-none text-muted">
                        {t("yourCart")}
                      </Link>
                    </li>
                  </ul>
                </div>
                <div className="col-6">
                  <ul className="list-unstyled small mb-0">
                    <li className="mb-1">
                      <Link href="/orders/track" className="text-decoration-none text-muted">
                        {t("trackOrder")}
                      </Link>
                    </li>
                    <li className="mb-1">
                      <Link href="/privacy" className="text-decoration-none text-muted">
                        {t("privacyPolicy")}
                      </Link>
                    </li>
                    <li className="mb-1">
                      <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="text-decoration-none text-muted">
                        {t("support")}
                      </a>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div className="border-top pt-2 copyright">
            <div className="d-flex flex-wrap justify-content-between align-items-center small text-muted">
              <p className="mb-0">
                Copyright &copy; {new Date().getFullYear()} {settings.BrandName}. All Rights Reserved.
              </p>
              <p className="mb-0">
                Designed &amp; Developed by{" "}
                <a
                  href="https://www.linkedin.com/in/ali-hani-a24332231"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-decoration-none text-dark fw-semibold"
                >
                  Eng. Ali Hani
                </a>
              </p>
            </div>
          </div>
        </div>
      </footer>

      {/* Cart Offcanvas Sidebar */}
      {cartOpen && (
        <div className="modal-backdrop fade show" style={{ zIndex: 1040 }} onClick={() => setCartOpen(false)} />
      )}
      <div
        className={`offcanvas offcanvas-end ${cartOpen ? "show" : ""}`}
        style={{ visibility: cartOpen ? "visible" : "hidden", zIndex: 1045 }}
        tabIndex={-1}
      >
        <div className="offcanvas-header border-bottom">
          <h5 className="offcanvas-title">
            {t("yourCart")} ({cartCount})
          </h5>
          <button type="button" className="btn-close text-reset" onClick={() => setCartOpen(false)}></button>
        </div>
        <div className="offcanvas-body d-flex flex-column">
          {cartItems.length > 0 ? (
            <>
              <div className="cart-items flex-grow-1 overflow-auto">
                {cartItems.map((item) => {
                  const unitPrice = getEffectivePrice(item.Product);
                  const imgUrl = item.Product.Images[0]?.ImageUrl || "/favicon.png";
                  return (
                    <div key={item.Id} className="cart-item d-flex align-items-center mb-3">
                      <div className="cart-item-image me-3" style={{ width: 60 }}>
                        <img src={imgUrl} alt={item.Product.Name} className="img-fluid rounded" />
                      </div>
                      <div className="cart-item-details flex-grow-1">
                        <h6 className="mb-0">{item.Product.Name}</h6>
                        {item.ProductSize && (
                          <>
                            <small className="text-muted">
                              {t("size")}: {item.ProductSize.SizeName}
                            </small>
                            <br />
                          </>
                        )}
                        <small className="text-muted">
                          {item.Quantity} x {Math.round(unitPrice)} L.E
                        </small>
                        {item.Product.HasFreeShipping && (
                          <div>
                            <FreeShippingBadge />
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn btn-black btn-sm"
                        onClick={() => removeCartItem(item.Id)}
                      >
                        X
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="cart-footer mt-auto pt-3 border-top">
                <div className="d-flex justify-content-between mb-3">
                  <strong>{t("subtotal")}:</strong>
                  <strong>{Math.round(cartSubtotal)} L.E</strong>
                </div>
                {cartFreeShipping && (
                  <div className="text-success small fw-bold mb-3">
                    <i className="bi bi-truck me-1"></i>Your order ships free · شحن مجاني
                  </div>
                )}
                <Link href="/cart/checkout" className="btn btn-primary btn-block w-100" onClick={() => setCartOpen(false)}>
                  {t("checkout")}
                </Link>
                <Link
                  href="/cart"
                  className="btn btn-outline-secondary btn-block w-100 mt-2"
                  onClick={() => setCartOpen(false)}
                >
                  {t("viewCart")}
                </Link>
              </div>
            </>
          ) : (
            <div className="text-center py-5">
              <i className="bi bi-cart display-4 text-muted"></i>
              <p className="mt-3">{t("emptyCart")}</p>
              <button type="button" className="btn btn-primary" onClick={() => setCartOpen(false)}>
                {t("startShopping")}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Added to Cart Toast Notification */}
      {toastMessage && (
        <div
          className="toast-container position-fixed top-0 start-50 translate-middle-x p-3"
          style={{ zIndex: 99999, maxWidth: "92vw", width: 440 }}
        >
          <div className="toast show align-items-center text-white bg-dark shadow-lg border-0 rounded-3" role="alert">
            <div className="d-flex align-items-center p-2">
              <div className="toast-body d-flex align-items-center flex-grow-1 py-1 px-2 fs-6">
                <span
                  className="rounded-circle bg-success text-white d-inline-flex align-items-center justify-content-center me-2"
                  style={{ width: 28, height: 28, minWidth: 28 }}
                >
                  <i className="bi bi-check2 fs-5"></i>
                </span>
                <span className="fw-bold">{toastMessage}</span>
              </div>
              <Link href="/cart" className="btn btn-sm btn-light fw-bold text-dark me-2 text-nowrap">
                {t("viewCart")}
              </Link>
              <button type="button" className="btn-close btn-close-white me-2 m-auto" onClick={dismissToast}></button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Float Button */}
      <a
        href={whatsappUrl}
        className="whatsapp-float"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        title="Chat with us on WhatsApp"
      >
        <i className="fa-brands fa-whatsapp" aria-hidden="true"></i>
      </a>
    </>
  );
}
