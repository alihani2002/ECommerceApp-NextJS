import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getSiteSettings, saveSiteSettings, saveShippingRates } from "@/lib/services/settings";
import { testBostaConnection, refreshBostaShippingRates } from "@/lib/services/bosta";
import { sendTelegramTest, enableTelegramOrderActions } from "@/lib/services/telegram";
import { uploadMediaFile } from "@/lib/storage";
import { getHeroImageList } from "@/types";

function sanitizeUrl(url?: string | null): string | null {
  if (!url || !url.trim()) return null;
  let u = url.trim();
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  return u;
}

function extractVerificationCode(input?: string | null): string | null {
  if (!input || !input.trim()) return null;
  const trimmed = input.trim();
  const match = trimmed.match(/content=["']([^"']+)["']/i);
  if (match) return match[1].trim();
  if (trimmed.toLowerCase().startsWith("google") && trimmed.toLowerCase().endsWith(".html")) {
    return trimmed.slice(6, -5);
  }
  return trimmed;
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const body = await req.json();
      const action = String(body.action || "");

      if (action === "testBosta") {
        const res = await testBostaConnection(body.apiKey, Boolean(body.useStaging));
        return NextResponse.json(res);
      }

      if (action === "refreshBostaRates") {
        const res = await refreshBostaShippingRates();
        return NextResponse.json(res);
      }

      if (action === "testTelegram") {
        const res = await sendTelegramTest(body.token, body.chatIds);
        return NextResponse.json(res);
      }

      if (action === "enableTelegramActions") {
        const webhookUrl = `${req.nextUrl.origin}/telegram/webhook`;
        const res = await enableTelegramOrderActions(webhookUrl);
        return NextResponse.json({ ...res, webhookUrl });
      }

      return NextResponse.json({ success: false, message: "Unknown JSON action" }, { status: 400 });
    }

    const formData = await req.formData();
    const current = await getSiteSettings();

    // Shipping prices map
    const shippingPrices: Record<number, number> = {};
    for (const [key, val] of formData.entries()) {
      const m = key.match(/^shippingPrices\[(\d+)\]$/);
      if (m) {
        const rateId = Number(m[1]);
        const rateVal = Number(String(val).replace(",", "."));
        if (!isNaN(rateId) && !isNaN(rateVal)) {
          shippingPrices[rateId] = rateVal;
        }
      }
    }
    if (Object.keys(shippingPrices).length > 0) {
      await saveShippingRates(shippingPrices);
    }

    // Uploads
    let LogoUrl = current.LogoUrl;
    const logoFile = formData.get("logoFile") as File | null;
    if (logoFile && typeof logoFile.arrayBuffer === "function" && logoFile.size > 0) {
      LogoUrl = await uploadMediaFile(logoFile, "uploads/site-settings");
    } else if (formData.get("removeLogo") === "true") {
      LogoUrl = null;
    }

    let FaviconUrl = current.FaviconUrl;
    const faviconFile = formData.get("faviconFile") as File | null;
    if (faviconFile && typeof faviconFile.arrayBuffer === "function" && faviconFile.size > 0) {
      FaviconUrl = await uploadMediaFile(faviconFile, "uploads/site-settings");
    } else if (formData.get("removeFavicon") === "true") {
      FaviconUrl = null;
    }

    // Hero Images
    let heroImages = getHeroImageList(current);
    const deletedUrls = formData.getAll("deletedHeroImageUrls").map(String);
    if (deletedUrls.length > 0) {
      heroImages = heroImages.filter((u) => !deletedUrls.includes(u));
    }

    const heroSingle = formData.get("heroImageFile") as File | null;
    let HeroImageUrl = current.HeroImageUrl;
    if (heroSingle && typeof heroSingle.arrayBuffer === "function" && heroSingle.size > 0) {
      const u = await uploadMediaFile(heroSingle, "uploads/site-settings");
      if (u) {
        HeroImageUrl = u;
        if (!heroImages.includes(u)) heroImages.unshift(u);
      }
    }

    const heroMulti = formData.getAll("heroImageFiles") as File[];
    for (const f of heroMulti) {
      if (f && typeof f.arrayBuffer === "function" && f.size > 0) {
        const u = await uploadMediaFile(f, "uploads/site-settings");
        if (u) heroImages.push(u);
      }
    }
    if (heroImages.length > 0) {
      HeroImageUrl = heroImages[0];
    }

    let HeroVideoUrl = String(formData.get("HeroVideoUrl") || "").trim() || current.HeroVideoUrl;
    const heroVideoFile = formData.get("heroVideoFile") as File | null;
    if (heroVideoFile && typeof heroVideoFile.arrayBuffer === "function" && heroVideoFile.size > 0) {
      const vUrl = await uploadMediaFile(heroVideoFile, "uploads/hero-videos");
      if (vUrl) HeroVideoUrl = vUrl;
    }

    const rawTelegramToken = String(formData.get("TelegramBotToken") || "").trim();
    const rawBostaKey = String(formData.get("BostaApiKey") || "").trim();
    const rawBostaSecret = String(formData.get("BostaWebhookSecret") || "").trim();

    const finalBostaKey = rawBostaKey || current.BostaApiKey;
    const finalPixelId = String(formData.get("MetaPixelId") || "").trim() || null;

    await saveSiteSettings({
      BrandName: String(formData.get("BrandName") || "").trim() || "Agha-Clothes.eg",
      Tagline: String(formData.get("Tagline") || "").trim() || null,
      Description:
        String(formData.get("Description") || "")
          .replace(/\s+/g, " ")
          .trim() || null,
      LogoUrl,
      FaviconUrl,
      HeroImageUrl,
      HeroImagesJson: JSON.stringify(heroImages),
      HeroVideoUrl,
      HeroMediaType: String(formData.get("HeroMediaType") || "carousel"),
      HeroMediaFit: String(formData.get("HeroMediaFit") || "natural"),
      HeroAutoPlayInterval: Math.max(2, Number(formData.get("HeroAutoPlayInterval") || 5)),
      HeroTitle: String(formData.get("HeroTitle") || "").trim() || null,
      HeroSubtitle: String(formData.get("HeroSubtitle") || "").trim() || null,
      HeroDescription: String(formData.get("HeroDescription") || "").trim() || null,
      HeroPrimaryColor: String(formData.get("HeroPrimaryColor") || "#ffffff"),
      HeroSecondaryColor: String(formData.get("HeroSecondaryColor") || "#000000"),
      HeroOverlayColor: String(formData.get("HeroOverlayColor") || "transparent"),
      HeroOverlayOpacity: Math.min(1, Math.max(0, Number(String(formData.get("HeroOverlayOpacity") || "0").replace(",", ".")))),
      HeroTitleFontSize: Number(formData.get("HeroTitleFontSize") || 110),
      HeroTitleVerticalOffset: Number(formData.get("HeroTitleVerticalOffset") || 0),
      HeroTitleAlignment: String(formData.get("HeroTitleAlignment") || "center"),
      WhatsAppNumber: String(formData.get("WhatsAppNumber") || "").trim() || null,
      ContactEmail: String(formData.get("ContactEmail") || "").trim() || null,
      PhoneNumber: String(formData.get("PhoneNumber") || "").trim() || null,
      Address: String(formData.get("Address") || "").trim() || null,
      InstagramUrl: sanitizeUrl(String(formData.get("InstagramUrl") || "")),
      FacebookUrl: sanitizeUrl(String(formData.get("FacebookUrl") || "")),
      TikTokUrl: sanitizeUrl(String(formData.get("TikTokUrl") || "")),
      XUrl: sanitizeUrl(String(formData.get("XUrl") || "")),
      TelegramBotToken: rawTelegramToken || current.TelegramBotToken,
      TelegramChatIds: String(formData.get("TelegramChatIds") || "").trim() || current.TelegramChatIds,
      BostaApiKey: finalBostaKey,
      BostaWebhookSecret: rawBostaSecret || current.BostaWebhookSecret,
      BostaUseStaging: formData.get("BostaUseStaging") === "true" || formData.get("BostaUseStaging") === "on",
      BostaAllowOpenPackage: formData.get("BostaAllowOpenPackage") === "true" || formData.get("BostaAllowOpenPackage") === "on",
      BostaAutoCreate: formData.get("BostaAutoCreate") === "true" || formData.get("BostaAutoCreate") === "on",
      BostaAutoUpdateRates: formData.get("BostaAutoUpdateRates") === "true" || formData.get("BostaAutoUpdateRates") === "on",
      BostaPickupGovernorate: String(formData.get("BostaPickupGovernorate") || "").trim() || "Monufia",
      BostaRateMarkup: Math.max(0, Number(String(formData.get("BostaRateMarkup") || "0").replace(",", "."))),
      BostaEnabled: (formData.get("BostaEnabled") === "true" || formData.get("BostaEnabled") === "on") && Boolean(finalBostaKey),
      MetaPixelId: finalPixelId,
      MetaPixelEnabled: (formData.get("MetaPixelEnabled") === "true" || formData.get("MetaPixelEnabled") === "on") && Boolean(finalPixelId),
      GoogleVerificationCode: extractVerificationCode(String(formData.get("GoogleVerificationCode") || "")),
      BingVerificationCode: extractVerificationCode(String(formData.get("BingVerificationCode") || "")),
      MetaKeywords: String(formData.get("MetaKeywords") || "").trim() || null,
      EnableSearchEngineIndexing:
        formData.get("EnableSearchEngineIndexing") === "true" || formData.get("EnableSearchEngineIndexing") === "on",
      RobotsCustomContent: String(formData.get("RobotsCustomContent") || "").trim() || null,
      CanonicalDomain: sanitizeUrl(String(formData.get("CanonicalDomain") || "")) || "https://agha-eg.tryasp.net",
    });

    return NextResponse.json({ success: true, message: "Site settings saved successfully." });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 500 }
    );
  }
}
