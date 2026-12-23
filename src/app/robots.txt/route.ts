import { NextRequest, NextResponse } from "next/server";
import { getSiteSettings } from "@/lib/services/settings";

function getBaseUrl(canonicalDomain: string | null, fallbackOrigin: string): string {
  if (canonicalDomain && canonicalDomain.trim()) {
    let trimmed = canonicalDomain.trim().replace(/\/+$/, "");
    if (!/^https?:\/\//i.test(trimmed)) trimmed = "https://" + trimmed;
    return trimmed;
  }
  return fallbackOrigin;
}

export async function GET(req: NextRequest) {
  const settings = await getSiteSettings();
  const baseUrl = getBaseUrl(settings.CanonicalDomain, req.nextUrl.origin);
  const lines: string[] = [];

  if (!settings.EnableSearchEngineIndexing) {
    lines.push("User-agent: *");
    lines.push("Disallow: /");
  } else {
    lines.push(`# Robots.txt for ${settings.BrandName}`);
    lines.push("User-agent: *");
    lines.push("Disallow: /Admin/");
    lines.push("Disallow: /admin/");
    lines.push("Disallow: /Identity/");
    lines.push("Disallow: /Cart/Checkout");
    lines.push("Disallow: /cart/checkout");
    lines.push("Disallow: /Cart/OrderConfirmation");
    lines.push("Disallow: /cart/order-confirmation");
    lines.push("Disallow: /Cart/BuyNow");
    lines.push("Disallow: /cart/buy-now");
    lines.push("Allow: /");
    lines.push("");
    lines.push("# Allow AI Search Agents (ChatGPT, Perplexity, Gemini, Claude, Copilot, Apple Intelligence)");
    for (const bot of [
      "GPTBot",
      "ChatGPT-User",
      "PerplexityBot",
      "ClaudeBot",
      "Google-Extended",
      "Applebot",
      "Bingbot",
    ]) {
      lines.push(`User-agent: ${bot}`);
      lines.push("Allow: /");
      lines.push("");
    }
    lines.push("User-agent: Googlebot-Image");
    lines.push("Allow: /uploads/");
    lines.push("Allow: /assets/");
    lines.push("Allow: /api/media/");
    lines.push("Allow: /favicon.ico");
    lines.push("Allow: /favicon.png");
    lines.push("");
    lines.push(`Sitemap: ${baseUrl}/sitemap.xml`);

    if (settings.RobotsCustomContent?.trim()) {
      lines.push("");
      lines.push("# Custom administrator rules");
      lines.push(settings.RobotsCustomContent.trim());
    }
  }

  return new NextResponse(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
