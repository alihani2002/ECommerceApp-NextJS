import { getAllProducts } from "@/lib/services/catalog";
import { getSiteSettings } from "@/lib/services/settings";
import { MetaCommerceClient } from "@/components/admin/MetaCommerceClient";

export const dynamic = "force-dynamic";

export default async function MetaCommercePage() {
  const [products, settings] = await Promise.all([getAllProducts(true), getSiteSettings()]);
  const origin = settings.CanonicalDomain?.replace(/\/$/, "") || "https://agha-eg.tryasp.net";
  return (
    <MetaCommerceClient
      products={products}
      pixelEnabled={Boolean(settings.MetaPixelEnabled && settings.MetaPixelId)}
      canonicalOrigin={origin}
    />
  );
}
