import { NextRequest, NextResponse } from "next/server";
import { getSiteSettings } from "@/lib/services/settings";
import { getAllCategories, getAllProducts } from "@/lib/services/catalog";
import { escapeHtml } from "@/lib/i18n";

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
  const today = new Date().toISOString().slice(0, 10);

  const urls: string[] = [];

  urls.push(`
    <url>
      <loc>${escapeHtml(baseUrl)}/</loc>
      <lastmod>${today}</lastmod>
      <changefreq>daily</changefreq>
      <priority>1.0</priority>
    </url>
    <url>
      <loc>${escapeHtml(baseUrl)}/shop</loc>
      <lastmod>${today}</lastmod>
      <changefreq>daily</changefreq>
      <priority>0.9</priority>
    </url>
    <url>
      <loc>${escapeHtml(baseUrl)}/privacy</loc>
      <lastmod>${today}</lastmod>
      <changefreq>monthly</changefreq>
      <priority>0.3</priority>
    </url>
  `);

  try {
    const categories = await getAllCategories();
    for (const cat of categories) {
      urls.push(`
        <url>
          <loc>${escapeHtml(baseUrl)}/shop?category=${cat.Id}</loc>
          <lastmod>${today}</lastmod>
          <changefreq>weekly</changefreq>
          <priority>0.8</priority>
        </url>
      `);
    }
  } catch {
    // soft fail
  }

  try {
    const products = await getAllProducts(true);
    for (const p of products) {
      const lastMod = new Date(p.LastUpdatedOn || p.CreatedOn || Date.now()).toISOString().slice(0, 10);
      const imgsXml = p.Images.filter((i) => i.ImageUrl)
        .map((i) => {
          const raw = i.ImageUrl!.trim();
          const loc = /^https?:\/\//i.test(raw) ? raw : `${baseUrl}${raw.startsWith("/") ? raw : "/" + raw}`;
          return `<image:image><image:loc>${escapeHtml(loc)}</image:loc><image:title>${escapeHtml(
            p.Name || settings.BrandName
          )}</image:title></image:image>`;
        })
        .join("");

      urls.push(`
        <url>
          <loc>${escapeHtml(baseUrl)}/shop/${p.Id}</loc>
          <lastmod>${lastMod}</lastmod>
          <changefreq>weekly</changefreq>
          <priority>0.8</priority>
          ${imgsXml}
        </url>
      `);
    }
  } catch {
    // soft fail
  }

  const xml = `<?xml version="1.0" encoding="utf-8" standalone="yes"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join("\n")}
</urlset>`;

  return new NextResponse(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
