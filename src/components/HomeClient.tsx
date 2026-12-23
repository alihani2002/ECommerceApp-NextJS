"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import type { Product, SiteSettings } from "@/types";
import { getHeroImageList, isDiscountActive, getEffectivePrice, PageViewType } from "@/types";
import { useStore } from "@/components/StoreProvider";
import { FreeShippingBadge, PageTracker } from "@/components/SharedWidgets";

export function HomeClient({ products, settings }: { products: Product[]; settings: SiteSettings }) {
  const { t, addItemToCart } = useStore();
  const [slideIdx, setSlideIdx] = useState(0);
  const [addingId, setAddingId] = useState<number | null>(null);

  const heroTitle = settings.HeroTitle?.trim() || settings.BrandName?.trim() || "AGHA";
  const heroSubtitle = settings.HeroSubtitle?.trim() || "CLOTHES";
  const heroDesc = settings.HeroDescription?.trim() || "Discover our latest collection.";
  const heroPrimary = settings.HeroPrimaryColor || "#ffffff";
  const heroSecondary = settings.HeroSecondaryColor || "#000000";
  const heroOverlay = settings.HeroOverlayColor || "transparent";
  const heroOpacity = Number(settings.HeroOverlayOpacity ?? 0);

  const heroImages = getHeroImageList(settings);
  const isVideo = settings.HeroMediaType?.toLowerCase() === "video" && Boolean(settings.HeroVideoUrl);
  const fitClass =
    settings.HeroMediaFit?.toLowerCase() === "contain-desktop"
      ? "hero-fit-contain-desktop"
      : settings.HeroMediaFit?.toLowerCase() === "cover"
      ? "hero-fit-cover"
      : "hero-fit-natural";
  const autoPlayIntervalMs = (settings.HeroAutoPlayInterval > 0 ? settings.HeroAutoPlayInterval : 5) * 1000;

  useEffect(() => {
    if (isVideo || heroImages.length <= 1) return;
    const iv = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % heroImages.length);
    }, autoPlayIntervalMs);
    return () => clearInterval(iv);
  }, [isVideo, heroImages.length, autoPlayIntervalMs]);

  async function handleQuickAdd(product: Product) {
    const firstSize = product.Sizes?.find((s) => !product.TrackInventory || s.Stock > 0);
    setAddingId(product.Id);
    await addItemToCart(product.Id, 1, firstSize?.Id || null, product.Name);
    setTimeout(() => setAddingId(null), 1500);
  }

  return (
    <>
      <PageTracker pageType={PageViewType.Home} />

      {/* Hero Section */}
      <div
        className={`hero hero-home agha-hero ${fitClass}`}
        style={
          {
            backgroundColor: heroPrimary,
            "--hero-primary": heroPrimary,
            "--hero-secondary": heroSecondary,
            "--hero-overlay": heroOverlay,
            "--hero-overlay-opacity": String(heroOpacity),
            "--hero-title-font-size": `${settings.HeroTitleFontSize > 0 ? settings.HeroTitleFontSize : 110}px`,
            "--hero-title-offset": `${settings.HeroTitleVerticalOffset || 0}px`,
            "--hero-title-align": settings.HeroTitleAlignment || "center",
          } as React.CSSProperties
        }
      >
        {isVideo ? (
          <video
            className="hero-video-bg"
            autoPlay
            muted
            loop
            playsInline
            poster={settings.HeroImageUrl || undefined}
          >
            <source src={settings.HeroVideoUrl!} type="video/mp4" />
          </video>
        ) : heroImages.length > 1 ? (
          <div id="heroCarousel" className="carousel slide carousel-fade hero-carousel-bg">
            <div className="carousel-indicators hero-indicators">
              {heroImages.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSlideIdx(i)}
                  className={i === slideIdx ? "active" : ""}
                  aria-label={`Slide ${i + 1}`}
                />
              ))}
            </div>
            <div className="carousel-inner w-100 h-100">
              {heroImages.map((img, i) => (
                <div key={img} className={`carousel-item w-100 h-100 ${i === slideIdx ? "active" : ""}`}>
                  <img src={img} className="hero-img-bg" alt={`${heroTitle} slide ${i + 1}`} />
                </div>
              ))}
            </div>
            <button
              className="carousel-control-prev hero-arrow hero-arrow-prev"
              type="button"
              onClick={() => setSlideIdx((slideIdx - 1 + heroImages.length) % heroImages.length)}
              aria-label="Previous slide"
            >
              <span className="carousel-control-prev-icon" aria-hidden="true"></span>
            </button>
            <button
              className="carousel-control-next hero-arrow hero-arrow-next"
              type="button"
              onClick={() => setSlideIdx((slideIdx + 1) % heroImages.length)}
              aria-label="Next slide"
            >
              <span className="carousel-control-next-icon" aria-hidden="true"></span>
            </button>
          </div>
        ) : heroImages.length === 1 ? (
          <img src={heroImages[0]} className="hero-img-bg" alt={heroTitle} />
        ) : null}

        {heroOpacity > 0 && heroOverlay !== "transparent" && <div className="hero-overlay"></div>}

        <div className="container">
          <div className="row justify-content-center align-items-center">
            <div className="col-lg-10">
              <div className="intro-excerpt hero-copy">
                <h1 className="hero-brand">{heroTitle}</h1>
                <p className="hero-tag animate-fade-in-up-delay-1">{heroSubtitle}</p>
                <p className="hero-desc animate-fade-in-up-delay-2">{heroDesc}</p>
                <div className="animate-fade-in-up-delay-3">
                  <Link href="/shop" className="btn-hero-outline">
                    {t("getYoursNow")}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <br />
      <br />
      <br />

      {/* Products Grid */}
      <div className="product-section pt-0">
        <div className="container">
          <div className="row mb-5">
            <div className="col-md-12 text-center">
              <h2 className="section-title">{t("ourProducts")}</h2>
            </div>
          </div>

          <div className="row" id="productsGrid">
            {products.map((product) => {
              const firstImage = product.Images[0];
              const firstSize = product.Sizes?.find((s) => !product.TrackInventory || s.Stock > 0);
              const canQuickAdd =
                product.Sizes && product.Sizes.length > 0
                  ? Boolean(firstSize)
                  : !product.TrackInventory || product.Stock > 0;
              const basePrice = Number(product.BasePrice ?? 0);
              const discountActive = isDiscountActive(product.DiscountPercentage, product.DiscountExpiryDate);
              const finalPrice = getEffectivePrice(product);

              return (
                <div key={product.Id} className="col-6 col-md-4 col-lg-3 mb-3 product-card">
                  <div className="product-item">
                    <div className="product-media">
                      <Link href={`/shop/${product.Id}`} className="d-block" aria-label={product.Name}>
                        <div className="product-thumbnail-wrap position-relative" style={{ overflow: "hidden" }}>
                          {firstImage?.ImageUrl ? (
                            <img
                              src={firstImage.ImageUrl}
                              className="img-fluid product-thumbnail w-100"
                              style={{ objectFit: "cover", aspectRatio: "3/4" }}
                              alt={product.Name}
                              loading="lazy"
                            />
                          ) : (
                            <div
                              className="product-thumbnail bg-light d-flex align-items-center justify-content-center"
                              style={{ aspectRatio: "3/4" }}
                            >
                              <i className="bi bi-image fs-1 text-muted"></i>
                            </div>
                          )}
                          {discountActive && (
                            <span className="product-badge-container">
                              <span className="product-badge">-{Math.round(Number(product.DiscountPercentage))}%</span>
                              <span className="sale-label">SALE</span>
                            </span>
                          )}
                        </div>
                      </Link>
                      {canQuickAdd && (
                        <button
                          type="button"
                          onClick={() => handleQuickAdd(product)}
                          className="quick-add-button"
                          aria-label={`Add ${product.Name} to cart`}
                          title="Add to cart"
                        >
                          {addingId === product.Id ? (
                            <i className="bi bi-check2 text-success"></i>
                          ) : (
                            <i className="bi bi-cart-plus"></i>
                          )}
                        </button>
                      )}
                    </div>
                    <h3 className="product-title">
                      <Link href={`/shop/${product.Id}`}>{product.Name}</Link>
                    </h3>
                    {discountActive ? (
                      <div className="product-prices">
                        <span className="original-price">{Math.round(basePrice)} L.E</span>
                        <span className="discounted-price">{Math.round(finalPrice)} L.E</span>
                      </div>
                    ) : (
                      <strong className="product-price">{Math.round(basePrice)} L.E</strong>
                    )}
                    {product.HasFreeShipping && (
                      <div className="mt-1">
                        <FreeShippingBadge />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {products.length === 0 && (
            <div className="text-center py-5 text-muted">
              <i className="bi bi-box-seam display-4 d-block mb-3"></i>
              <h4>{t("noProductsFound")}</h4>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
