"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { SiteSettings, ShippingRate } from "@/types";
import { getHeroImageList } from "@/types";

export function SiteSettingsClient({
  settings,
  shippingRates,
}: {
  settings: SiteSettings;
  shippingRates: ShippingRate[];
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const [telegramStatus, setTelegramStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [bostaStatus, setBostaStatus] = useState<{ text: string; ok: boolean } | null>(null);

  const [fontSize, setFontSize] = useState(settings.HeroTitleFontSize || 110);
  const [vertOffset, setVertOffset] = useState(settings.HeroTitleVerticalOffset || 0);
  const [heroTitle, setHeroTitle] = useState(settings.HeroTitle || "AGHA");
  const [heroPrimary, setHeroPrimary] = useState(settings.HeroPrimaryColor || "#ffffff");
  const [heroSecondary, setHeroSecondary] = useState(settings.HeroSecondaryColor || "#000000");

  const [origin, setOrigin] = useState(settings.CanonicalDomain || "https://your-site.vercel.app");
  useEffect(() => {
    if (typeof window !== "undefined") setOrigin(window.location.origin);
  }, []);

  const heroImages = getHeroImageList(settings);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setBannerMsg(null);
    const fd = new FormData(e.currentTarget);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      setBannerMsg({
        text: data.message || (data.success ? "Saved!" : "Failed to save"),
        ok: Boolean(data.success),
      });
      if (data.success) router.refresh();
    } catch {
      setBannerMsg({ text: "Network error saving settings.", ok: false });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestTelegram(formEl: HTMLFormElement) {
    setTelegramStatus({ text: "Sending test...", ok: true });
    const token = (formEl.elements.namedItem("TelegramBotToken") as HTMLInputElement)?.value || "";
    const chatIds = (formEl.elements.namedItem("TelegramChatIds") as HTMLTextAreaElement)?.value || "";
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "testTelegram", token, chatIds }),
    });
    const data = await res.json();
    setTelegramStatus({ text: data.message, ok: Boolean(data.success) });
  }

  async function handleEnableTelegramButtons() {
    setTelegramStatus({ text: "Enabling webhook...", ok: true });
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "enableTelegramActions" }),
    });
    const data = await res.json();
    setTelegramStatus({ text: data.message, ok: Boolean(data.success) });
  }

  async function handleTestBosta(formEl: HTMLFormElement) {
    setBostaStatus({ text: "Testing connection...", ok: true });
    const apiKey = (formEl.elements.namedItem("BostaApiKey") as HTMLInputElement)?.value || "";
    const useStaging = (formEl.elements.namedItem("BostaUseStaging") as HTMLInputElement)?.checked || false;
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "testBosta", apiKey, useStaging }),
    });
    const data = await res.json();
    setBostaStatus({ text: data.message, ok: Boolean(data.success) });
  }

  async function handleRefreshBostaRates() {
    setBostaStatus({ text: "Updating shipping prices from Bosta...", ok: true });
    const res = await fetch("/api/admin/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "refreshBostaRates" }),
    });
    const data = await res.json();
    setBostaStatus({ text: data.message, ok: Boolean(data.success) });
    if (data.success) router.refresh();
  }

  const bostaWebhookUrl = `${origin}/bosta/webhook?secret=${encodeURIComponent(
    settings.BostaWebhookSecret || "YOUR_SECRET"
  )}`;

  return (
    <form onSubmit={handleSubmit}>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h1 className="h3 mb-1 fw-bold">Site Settings</h1>
          <p className="text-muted mb-0">
            Configure branding, hero banner, shipping prices, Telegram bot, Bosta courier, Meta Pixel &amp; SEO.
          </p>
        </div>
        <button type="submit" disabled={saving} className="btn btn-primary px-4">
          <i className="bi bi-check2-circle me-1"></i>
          {saving ? "Saving..." : "Save site settings"}
        </button>
      </div>

      {bannerMsg && (
        <div className={`alert ${bannerMsg.ok ? "alert-success" : "alert-danger"} mb-4`}>{bannerMsg.text}</div>
      )}

      <div className="row g-4">
        {/* Brand Identity */}
        <div className="col-lg-6">
          <div className="card border-0 shadow-sm h-100" id="brand">
            <div className="card-body">
              <h2 className="h5 fw-bold mb-3">
                <i className="bi bi-shop me-2"></i>Brand Identity
              </h2>
              <div className="mb-3">
                <label className="form-label fw-semibold">Brand Name</label>
                <input type="text" name="BrandName" defaultValue={settings.BrandName} className="form-control" required />
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">Tagline</label>
                <input type="text" name="Tagline" defaultValue={settings.Tagline || ""} className="form-control" />
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">About / SEO Description</label>
                <textarea
                  name="Description"
                  rows={3}
                  defaultValue={settings.Description || ""}
                  className="form-control"
                />
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">Logo</label>
                <input type="file" name="logoFile" accept="image/*" className="form-control" />
                {settings.LogoUrl && (
                  <div className="mt-2">
                    <img
                      src={settings.LogoUrl}
                      alt="Logo"
                      className="img-thumbnail"
                      style={{ height: 60, objectFit: "contain" }}
                    />
                    <div className="form-check mt-1">
                      <input type="checkbox" name="removeLogo" value="true" id="remLogo" className="form-check-input" />
                      <label htmlFor="remLogo" className="form-check-label text-danger small">
                        Remove logo
                      </label>
                    </div>
                  </div>
                )}
              </div>
              <div>
                <label className="form-label fw-semibold">Favicon</label>
                <input type="file" name="faviconFile" accept="image/*" className="form-control" />
              </div>
            </div>
          </div>
        </div>

        {/* Contact & Social */}
        <div className="col-lg-6">
          <div className="card border-0 shadow-sm h-100" id="contact">
            <div className="card-body">
              <h2 className="h5 fw-bold mb-3">
                <i className="bi bi-telephone me-2"></i>Contact &amp; Social
              </h2>
              <div className="mb-3">
                <label className="form-label fw-semibold">WhatsApp Number</label>
                <input
                  type="text"
                  name="WhatsAppNumber"
                  defaultValue={settings.WhatsAppNumber || ""}
                  className="form-control"
                  placeholder="201098258326"
                />
              </div>
              <div className="row g-2 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-semibold">Phone</label>
                  <input
                    type="text"
                    name="PhoneNumber"
                    defaultValue={settings.PhoneNumber || ""}
                    className="form-control"
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-semibold">Email</label>
                  <input
                    type="email"
                    name="ContactEmail"
                    defaultValue={settings.ContactEmail || ""}
                    className="form-control"
                  />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">Address</label>
                <input type="text" name="Address" defaultValue={settings.Address || ""} className="form-control" />
              </div>
              <div className="row g-2">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Instagram URL</label>
                  <input
                    type="text"
                    name="InstagramUrl"
                    defaultValue={settings.InstagramUrl || ""}
                    className="form-control"
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Facebook URL</label>
                  <input
                    type="text"
                    name="FacebookUrl"
                    defaultValue={settings.FacebookUrl || ""}
                    className="form-control"
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">TikTok URL</label>
                  <input
                    type="text"
                    name="TikTokUrl"
                    defaultValue={settings.TikTokUrl || ""}
                    className="form-control"
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">X (Twitter) URL</label>
                  <input type="text" name="XUrl" defaultValue={settings.XUrl || ""} className="form-control" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Home Hero */}
        <div className="col-12">
          <div className="card border-0 shadow-sm" id="hero">
            <div className="card-body">
              <h2 className="h5 fw-bold mb-3">
                <i className="bi bi-stars me-2"></i>Home Hero &amp; Media Banner
              </h2>
              <div className="row g-3">
                <div className="col-md-4">
                  <label className="form-label fw-semibold">Hero Media Type</label>
                  <select name="HeroMediaType" defaultValue={settings.HeroMediaType} className="form-select">
                    <option value="carousel">Multi-Image Carousel</option>
                    <option value="video">Ambient Background Video (MP4)</option>
                    <option value="image">Single Static Image</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-semibold">Desktop Display Fit</label>
                  <select name="HeroMediaFit" defaultValue={settings.HeroMediaFit} className="form-select">
                    <option value="natural">Full Height (No Cropping)</option>
                    <option value="contain-desktop">Contain on Desktop</option>
                    <option value="cover">Cover Screen</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-semibold">Autoplay Speed (Seconds)</label>
                  <input
                    type="number"
                    name="HeroAutoPlayInterval"
                    min={2}
                    max={30}
                    defaultValue={settings.HeroAutoPlayInterval}
                    className="form-control"
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">Add Carousel Images</label>
                  <input type="file" name="heroImageFiles" multiple accept="image/*" className="form-control" />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-semibold">Hero Video URL (or upload below)</label>
                  <input
                    type="text"
                    name="HeroVideoUrl"
                    defaultValue={settings.HeroVideoUrl || ""}
                    className="form-control mb-1"
                    placeholder="https://.../video.mp4"
                  />
                  <input type="file" name="heroVideoFile" accept="video/mp4,video/webm" className="form-control form-control-sm" />
                </div>

                {heroImages.length > 0 && (
                  <div className="col-12">
                    <label className="form-label fw-semibold">Active Hero Slides ({heroImages.length})</label>
                    <div className="row g-2">
                      {heroImages.map((img, i) => (
                        <div key={img} className="col-6 col-md-3">
                          <div className="border rounded p-2 text-center bg-light">
                            <img
                              src={img}
                              alt=""
                              className="w-100 rounded mb-1"
                              style={{ height: 110, objectFit: "contain", background: "#111" }}
                            />
                            <div className="form-check d-inline-block">
                              <input
                                type="checkbox"
                                name="deletedHeroImageUrls"
                                value={img}
                                id={`delHero_${i}`}
                                className="form-check-input"
                              />
                              <label htmlFor={`delHero_${i}`} className="form-check-label text-danger small">
                                Delete Slide
                              </label>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="col-md-4">
                  <label className="form-label fw-semibold">Hero Title</label>
                  <input
                    type="text"
                    name="HeroTitle"
                    value={heroTitle}
                    onChange={(e) => setHeroTitle(e.target.value)}
                    className="form-control"
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-semibold">Hero Subtitle</label>
                  <input
                    type="text"
                    name="HeroSubtitle"
                    defaultValue={settings.HeroSubtitle || ""}
                    className="form-control"
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-semibold">Hero Description</label>
                  <input
                    type="text"
                    name="HeroDescription"
                    defaultValue={settings.HeroDescription || ""}
                    className="form-control"
                  />
                </div>

                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Background Color</label>
                  <input
                    type="color"
                    name="HeroPrimaryColor"
                    value={heroPrimary}
                    onChange={(e) => setHeroPrimary(e.target.value)}
                    className="form-control form-control-color w-100"
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Text Color</label>
                  <input
                    type="color"
                    name="HeroSecondaryColor"
                    value={heroSecondary}
                    onChange={(e) => setHeroSecondary(e.target.value)}
                    className="form-control form-control-color w-100"
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Overlay Color</label>
                  <input
                    type="color"
                    name="HeroOverlayColor"
                    defaultValue={
                      settings.HeroOverlayColor && settings.HeroOverlayColor.startsWith("#")
                        ? settings.HeroOverlayColor
                        : "#000000"
                    }
                    className="form-control form-control-color w-100"
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Overlay Opacity (0 - 1)</label>
                  <input
                    type="number"
                    name="HeroOverlayOpacity"
                    min={0}
                    max={1}
                    step="0.05"
                    defaultValue={settings.HeroOverlayOpacity}
                    className="form-control"
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Title Font Size ({fontSize}px)</label>
                  <input
                    type="range"
                    name="HeroTitleFontSize"
                    min={30}
                    max={220}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="form-range"
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Vertical Offset ({vertOffset}px)</label>
                  <input
                    type="range"
                    name="HeroTitleVerticalOffset"
                    min={-200}
                    max={200}
                    value={vertOffset}
                    onChange={(e) => setVertOffset(Number(e.target.value))}
                    className="form-range"
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Title Alignment</label>
                  <select name="HeroTitleAlignment" defaultValue={settings.HeroTitleAlignment} className="form-select">
                    <option value="center">Center</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Shipping Prices by Governorate */}
        <div className="col-12">
          <div className="card border-0 shadow-sm" id="shipping">
            <div className="card-body">
              <h2 className="h5 fw-bold mb-1">
                <i className="bi bi-truck me-2"></i>Shipping Prices by Governorate
              </h2>
              <p className="text-muted small mb-3">Charged once per order based on selected governorate.</p>
              <div className="row g-3">
                {shippingRates.map((rate) => (
                  <div key={rate.Id} className="col-6 col-md-4 col-lg-3">
                    <label className="form-label small mb-1">{rate.Governorate}</label>
                    <div className="input-group input-group-sm">
                      <input
                        type="number"
                        min={0}
                        step="1"
                        name={`shippingPrices[${rate.Id}]`}
                        defaultValue={Math.round(rate.Price)}
                        className="form-control"
                      />
                      <span className="input-group-text">L.E</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Telegram Notifications */}
        <div className="col-12">
          <div className="card border-0 shadow-sm" id="notifications">
            <div className="card-body">
              <h2 className="h5 fw-bold mb-1">
                <i className="bi bi-telegram me-2"></i>Telegram Order Notifications
              </h2>
              <p className="text-muted small mb-3">Receive every order on Telegram with interactive Confirm/Cancel buttons.</p>
              <div className="row g-3">
                <div className="col-lg-5">
                  <label className="form-label fw-semibold">Telegram Bot Token</label>
                  <input
                    type="password"
                    name="TelegramBotToken"
                    className="form-control"
                    placeholder={
                      settings.TelegramBotToken ? "Saved — leave blank to keep current token" : "123456:ABC..."
                    }
                  />
                </div>
                <div className="col-lg-7">
                  <label className="form-label fw-semibold">Recipient Chat IDs (comma or newline separated)</label>
                  <textarea
                    name="TelegramChatIds"
                    rows={2}
                    defaultValue={settings.TelegramChatIds || ""}
                    className="form-control"
                    placeholder="123456789"
                  />
                </div>
                <div className="col-12 d-flex flex-wrap align-items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => handleTestTelegram(e.currentTarget.closest("form")!)}
                    className="btn btn-outline-primary btn-sm"
                  >
                    Send test message
                  </button>
                  <button
                    type="button"
                    onClick={handleEnableTelegramButtons}
                    className="btn btn-outline-success btn-sm"
                  >
                    Enable confirm / cancel buttons
                  </button>
                  {telegramStatus && (
                    <span className={`small ${telegramStatus.ok ? "text-success" : "text-danger"}`}>
                      {telegramStatus.text}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bosta Courier Integration */}
        <div className="col-12">
          <div className="card border-0 shadow-sm" id="bosta">
            <div className="card-body">
              <h2 className="h5 fw-bold mb-1">
                <i className="bi bi-box-seam me-2"></i>Bosta Shipping Integration
              </h2>
              <p className="text-muted small mb-3">
                Create Bosta deliveries straight from orders and receive automatic delivery status updates.
              </p>
              <div className="row g-3">
                <div className="col-12 d-flex flex-wrap gap-4">
                  <div className="form-check form-switch">
                    <input
                      type="checkbox"
                      name="BostaEnabled"
                      defaultChecked={settings.BostaEnabled}
                      id="bostaEn"
                      className="form-check-input"
                    />
                    <label htmlFor="bostaEn" className="form-check-label">
                      Enable Bosta
                    </label>
                  </div>
                  <div className="form-check form-switch">
                    <input
                      type="checkbox"
                      name="BostaUseStaging"
                      defaultChecked={settings.BostaUseStaging}
                      id="bostaStg"
                      className="form-check-input"
                    />
                    <label htmlFor="bostaStg" className="form-check-label">
                      Use staging environment
                    </label>
                  </div>
                  <div className="form-check form-switch">
                    <input
                      type="checkbox"
                      name="BostaAllowOpenPackage"
                      defaultChecked={settings.BostaAllowOpenPackage}
                      id="bostaOpen"
                      className="form-check-input"
                    />
                    <label htmlFor="bostaOpen" className="form-check-label">
                      Allow customer to open package
                    </label>
                  </div>
                  <div className="form-check form-switch">
                    <input
                      type="checkbox"
                      name="BostaAutoCreate"
                      defaultChecked={settings.BostaAutoCreate}
                      id="bostaAuto"
                      className="form-check-input"
                    />
                    <label htmlFor="bostaAuto" className="form-check-label">
                      Auto-create shipment on Confirm
                    </label>
                  </div>
                </div>

                <div className="col-lg-6">
                  <label className="form-label fw-semibold">Bosta API Key</label>
                  <input
                    type="password"
                    name="BostaApiKey"
                    className="form-control"
                    placeholder={settings.BostaApiKey ? "Saved — leave blank to keep current key" : "Paste API key"}
                  />
                </div>
                <div className="col-lg-6">
                  <label className="form-label fw-semibold">Webhook Secret</label>
                  <input
                    type="password"
                    name="BostaWebhookSecret"
                    className="form-control"
                    placeholder={
                      settings.BostaWebhookSecret ? "Saved — leave blank to keep current secret" : "Random secret"
                    }
                  />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Webhook URL for Bosta Dashboard</label>
                  <input type="text" readOnly value={bostaWebhookUrl} className="form-control bg-light" />
                </div>
                <div className="col-lg-6">
                  <label className="form-label fw-semibold">Pickup Governorate</label>
                  <input
                    type="text"
                    name="BostaPickupGovernorate"
                    defaultValue={settings.BostaPickupGovernorate || "Monufia"}
                    className="form-control"
                  />
                </div>
                <div className="col-lg-6">
                  <label className="form-label fw-semibold">Extra Markup on Bosta Price (L.E)</label>
                  <input
                    type="number"
                    min={0}
                    name="BostaRateMarkup"
                    defaultValue={settings.BostaRateMarkup}
                    className="form-control"
                  />
                </div>
                <div className="col-12 d-flex flex-wrap align-items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => handleTestBosta(e.currentTarget.closest("form")!)}
                    className="btn btn-outline-primary btn-sm"
                  >
                    Test connection
                  </button>
                  <button type="button" onClick={handleRefreshBostaRates} className="btn btn-outline-success btn-sm">
                    Update shipping prices now
                  </button>
                  {bostaStatus && (
                    <span className={`small ${bostaStatus.ok ? "text-success" : "text-danger"}`}>
                      {bostaStatus.text}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Meta Pixel & SEO */}
        <div className="col-12">
          <div className="card border-0 shadow-sm" id="pixel">
            <div className="card-body">
              <h2 className="h5 fw-bold mb-3">
                <i className="bi bi-meta me-2"></i>Meta Pixel &amp; SEO
              </h2>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label fw-semibold">Meta Pixel ID</label>
                  <input
                    type="text"
                    name="MetaPixelId"
                    defaultValue={settings.MetaPixelId || ""}
                    className="form-control"
                    placeholder="123456789012345"
                  />
                </div>
                <div className="col-md-6 d-flex align-items-end">
                  <div className="form-check form-switch mb-2">
                    <input
                      type="checkbox"
                      name="MetaPixelEnabled"
                      defaultChecked={settings.MetaPixelEnabled}
                      id="pixelEn"
                      className="form-check-input"
                    />
                    <label htmlFor="pixelEn" className="form-check-label fw-semibold">
                      Enable Meta Pixel Tracking
                    </label>
                  </div>
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-semibold">Google Verification Code</label>
                  <input
                    type="text"
                    name="GoogleVerificationCode"
                    defaultValue={settings.GoogleVerificationCode || ""}
                    className="form-control"
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-semibold">Bing Verification Code</label>
                  <input
                    type="text"
                    name="BingVerificationCode"
                    defaultValue={settings.BingVerificationCode || ""}
                    className="form-control"
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-semibold">Canonical Domain</label>
                  <input
                    type="text"
                    name="CanonicalDomain"
                    defaultValue={settings.CanonicalDomain || ""}
                    className="form-control"
                  />
                </div>
                <div className="col-12">
                  <label className="form-label fw-semibold">SEO Keywords (AR &amp; EN)</label>
                  <textarea
                    name="MetaKeywords"
                    rows={2}
                    defaultValue={settings.MetaKeywords || ""}
                    className="form-control"
                  />
                </div>
                <div className="col-12">
                  <div className="form-check form-switch">
                    <input
                      type="checkbox"
                      name="EnableSearchEngineIndexing"
                      defaultChecked={settings.EnableSearchEngineIndexing}
                      id="seoIdx"
                      className="form-check-input"
                    />
                    <label htmlFor="seoIdx" className="form-check-label fw-semibold">
                      Enable Search Engine &amp; AI Indexing (Google, Bing, ChatGPT, Perplexity)
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 text-end">
        <button type="submit" disabled={saving} className="btn btn-primary px-5 py-2 fw-bold">
          {saving ? "Saving..." : "Save site settings"}
        </button>
      </div>
    </form>
  );
}
