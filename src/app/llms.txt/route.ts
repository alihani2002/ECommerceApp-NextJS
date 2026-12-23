import { NextRequest, NextResponse } from "next/server";
import { getSiteSettings } from "@/lib/services/settings";
import { getAllCategories, getAllProducts } from "@/lib/services/catalog";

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

  lines.push(`# ${settings.BrandName}`);
  lines.push("");
  const summary = settings.Description?.trim() || settings.Tagline?.trim();
  if (summary) lines.push(`> ${summary}`);
  lines.push("");
  lines.push("## About");
  lines.push(`- ${settings.BrandName} is an online clothing store based in Egypt.`);
  lines.push("- Currency: Egyptian pound (EGP). Payment: cash on delivery.");
  lines.push("- Delivery: all governorates in Egypt via courier. Shipping price depends on the governorate and is shown at checkout.");
  lines.push("- Language: Arabic and English.");
  if (settings.WhatsAppNumber?.trim()) lines.push(`- WhatsApp: +${settings.WhatsAppNumber.trim().replace(/^\+/, "")}`);
  if (settings.ContactEmail?.trim()) lines.push(`- Email: ${settings.ContactEmail}`);
  if (settings.Address?.trim()) lines.push(`- Location: ${settings.Address}`);
  lines.push("");
  lines.push("## Main pages");
  lines.push(`- [Home](${baseUrl}/)`);
  lines.push(`- [Shop all products](${baseUrl}/shop)`);

  try {
    const categories = await getAllCategories();
    if (categories.length > 0) {
      lines.push("");
      lines.push("## Categories");
      for (const cat of categories) {
        lines.push(
          `- [${cat.Name}](${baseUrl}/shop?category=${cat.Id})${cat.Description?.trim() ? `: ${cat.Description.trim()}` : ""}`
        );
      }
    }
  } catch {
    // ignore
  }

  try {
    const products = (await getAllProducts(true)).slice(0, 100);
    if (products.length > 0) {
      lines.push("");
      lines.push("## Products");
      for (const p of products) {
        const price = p.BasePrice != null ? ` - from ${Math.round(p.BasePrice)} EGP` : "";
        lines.push(`- [${p.Name}](${baseUrl}/shop/${p.Id})${price}`);
      }
    }
  } catch {
    // ignore
  }

  return new NextResponse(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
