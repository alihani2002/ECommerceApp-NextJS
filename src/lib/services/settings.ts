import { cache } from "react";
import { query } from "../db";
import { cached, clearDataCache } from "../data-cache";
import type { SiteSettings, ShippingRate } from "@/types";
import { UNSERVED_GOVERNORATES } from "@/types";

export async function getSiteSettings(): Promise<SiteSettings> {
  const res = await query(`SELECT * FROM "SiteSettings" ORDER BY "Id" ASC LIMIT 1`);
  if (res.rows.length > 0) {
    const row = res.rows[0];
    return {
      ...row,
      HeroOverlayOpacity: Number(row.HeroOverlayOpacity ?? 0),
      BostaRateMarkup: Number(row.BostaRateMarkup ?? 0),
      HeroAutoPlayInterval: Number(row.HeroAutoPlayInterval ?? 5),
      HeroTitleFontSize: Number(row.HeroTitleFontSize ?? 110),
      HeroTitleVerticalOffset: Number(row.HeroTitleVerticalOffset ?? 0),
      BostaEnabled: Boolean(row.BostaEnabled),
      BostaUseStaging: Boolean(row.BostaUseStaging),
      BostaAllowOpenPackage: Boolean(row.BostaAllowOpenPackage),
      BostaAutoCreate: Boolean(row.BostaAutoCreate),
      BostaAutoUpdateRates: Boolean(row.BostaAutoUpdateRates),
      MetaPixelEnabled: Boolean(row.MetaPixelEnabled),
      EnableSearchEngineIndexing: row.EnableSearchEngineIndexing !== false,
    } as SiteSettings;
  }

  return {
    Id: 1,
    BrandName: "Agha-Clothes.eg",
    Tagline: "Agha Clothes",
    Description: null,
    LogoUrl: null,
    FaviconUrl: null,
    HeroImageUrl: null,
    HeroImagesJson: null,
    HeroVideoUrl: null,
    HeroMediaType: "carousel",
    HeroMediaFit: "natural",
    HeroAutoPlayInterval: 5,
    HeroTitle: "AGHA",
    HeroSubtitle: "CLOTHES",
    HeroDescription: "Discover our latest collection.",
    HeroPrimaryColor: "#ffffff",
    HeroSecondaryColor: "#000000",
    HeroOverlayColor: "transparent",
    HeroOverlayOpacity: 0,
    HeroTitleFontSize: 110,
    HeroTitleVerticalOffset: 0,
    HeroTitleAlignment: "center",
    WhatsAppNumber: "201098258326",
    ContactEmail: "AGHAEG96@GMAIL.COM",
    PhoneNumber: "01098258326 - 01095912877",
    Address: "Al-Menofia",
    InstagramUrl: null,
    FacebookUrl: null,
    TikTokUrl: null,
    XUrl: null,
    TelegramBotToken: null,
    TelegramChatIds: null,
    BostaEnabled: false,
    BostaApiKey: null,
    BostaUseStaging: false,
    BostaWebhookSecret: null,
    BostaAllowOpenPackage: false,
    BostaAutoCreate: false,
    BostaAutoUpdateRates: false,
    BostaPickupGovernorate: "Monufia",
    BostaRateMarkup: 0,
    BostaRatesUpdatedAtUtc: null,
    BostaRatesLastResult: null,
    MetaPixelEnabled: false,
    MetaPixelId: null,
    GoogleVerificationCode: "s0XL8jxZNPYhEpcI6OVqwoK1xw6TOAIsNdJkD-2UoGw",
    BingVerificationCode: null,
    MetaKeywords:
      "agha, agha eg, agha clothes, آغا, ملابس آغا, hoodies, oversized t-shirts, streetwear egypt, online shopping egypt, تيشرتات, هوديز رجالي",
    EnableSearchEngineIndexing: true,
    RobotsCustomContent: null,
    CanonicalDomain: "https://agha-eg.tryasp.net",
    UpdatedAtUtc: new Date(),
  };
}

/** Cached read for the public storefront. Admin and integrations read fresh. */
export const getStorefrontSettings = cache(() => cached("settings", getSiteSettings));

export async function saveSiteSettings(settings: Partial<SiteSettings>): Promise<void> {
  const current = await getSiteSettings();
  const m: SiteSettings = { ...current, ...settings };

  await query(
    `UPDATE "SiteSettings" SET
      "BrandName" = $1,
      "Tagline" = $2,
      "Description" = $3,
      "LogoUrl" = $4,
      "FaviconUrl" = $5,
      "HeroImageUrl" = $6,
      "HeroImagesJson" = $7,
      "HeroVideoUrl" = $8,
      "HeroMediaType" = $9,
      "HeroMediaFit" = $10,
      "HeroAutoPlayInterval" = $11,
      "HeroTitle" = $12,
      "HeroSubtitle" = $13,
      "HeroDescription" = $14,
      "HeroPrimaryColor" = $15,
      "HeroSecondaryColor" = $16,
      "HeroOverlayColor" = $17,
      "HeroOverlayOpacity" = $18,
      "HeroTitleFontSize" = $19,
      "HeroTitleVerticalOffset" = $20,
      "HeroTitleAlignment" = $21,
      "WhatsAppNumber" = $22,
      "ContactEmail" = $23,
      "PhoneNumber" = $24,
      "Address" = $25,
      "InstagramUrl" = $26,
      "FacebookUrl" = $27,
      "TikTokUrl" = $28,
      "XUrl" = $29,
      "TelegramBotToken" = $30,
      "TelegramChatIds" = $31,
      "BostaEnabled" = $32,
      "BostaApiKey" = $33,
      "BostaUseStaging" = $34,
      "BostaWebhookSecret" = $35,
      "BostaAllowOpenPackage" = $36,
      "BostaAutoCreate" = $37,
      "BostaAutoUpdateRates" = $38,
      "BostaPickupGovernorate" = $39,
      "BostaRateMarkup" = $40,
      "BostaRatesUpdatedAtUtc" = $41,
      "BostaRatesLastResult" = $42,
      "MetaPixelEnabled" = $43,
      "MetaPixelId" = $44,
      "GoogleVerificationCode" = $45,
      "BingVerificationCode" = $46,
      "MetaKeywords" = $47,
      "EnableSearchEngineIndexing" = $48,
      "RobotsCustomContent" = $49,
      "CanonicalDomain" = $50,
      "UpdatedAtUtc" = NOW()
    WHERE "Id" = $51`,
    [
      m.BrandName || "Agha-Clothes.eg",
      m.Tagline,
      m.Description,
      m.LogoUrl,
      m.FaviconUrl,
      m.HeroImageUrl,
      m.HeroImagesJson,
      m.HeroVideoUrl,
      m.HeroMediaType || "carousel",
      m.HeroMediaFit || "natural",
      m.HeroAutoPlayInterval || 5,
      m.HeroTitle,
      m.HeroSubtitle,
      m.HeroDescription,
      m.HeroPrimaryColor || "#ffffff",
      m.HeroSecondaryColor || "#000000",
      m.HeroOverlayColor || "transparent",
      m.HeroOverlayOpacity ?? 0,
      m.HeroTitleFontSize || 110,
      m.HeroTitleVerticalOffset ?? 0,
      m.HeroTitleAlignment || "center",
      m.WhatsAppNumber,
      m.ContactEmail,
      m.PhoneNumber,
      m.Address,
      m.InstagramUrl,
      m.FacebookUrl,
      m.TikTokUrl,
      m.XUrl,
      m.TelegramBotToken,
      m.TelegramChatIds,
      Boolean(m.BostaEnabled),
      m.BostaApiKey,
      Boolean(m.BostaUseStaging),
      m.BostaWebhookSecret,
      Boolean(m.BostaAllowOpenPackage),
      Boolean(m.BostaAutoCreate),
      Boolean(m.BostaAutoUpdateRates),
      m.BostaPickupGovernorate,
      m.BostaRateMarkup ?? 0,
      m.BostaRatesUpdatedAtUtc ? new Date(m.BostaRatesUpdatedAtUtc) : null,
      m.BostaRatesLastResult,
      Boolean(m.MetaPixelEnabled),
      m.MetaPixelId,
      m.GoogleVerificationCode,
      m.BingVerificationCode,
      m.MetaKeywords,
      Boolean(m.EnableSearchEngineIndexing),
      m.RobotsCustomContent,
      m.CanonicalDomain,
      m.Id,
    ]
  );
  clearDataCache();
}

export async function getShippingRates(includeUnserved = false): Promise<ShippingRate[]> {
  const res = await query<{ Id: number; Governorate: string; Price: string | number }>(
    `SELECT "Id", "Governorate", "Price" FROM "ShippingRates" ORDER BY "Id" ASC`
  );
  const list: ShippingRate[] = res.rows.map((r) => ({
    Id: Number(r.Id),
    Governorate: r.Governorate,
    Price: Number(r.Price ?? 0),
  }));
  return includeUnserved ? list : list.filter((r) => !UNSERVED_GOVERNORATES.includes(r.Governorate));
}

export async function saveShippingRates(ratesMap: Record<number, number>): Promise<void> {
  for (const [idStr, price] of Object.entries(ratesMap)) {
    const id = Number(idStr);
    if (!isNaN(id) && price >= 0) {
      await query(`UPDATE "ShippingRates" SET "Price" = $1 WHERE "Id" = $2`, [price, id]);
    }
  }
}
