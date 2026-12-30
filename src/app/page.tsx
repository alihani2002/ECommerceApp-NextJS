import { getStorefrontProducts } from "@/lib/services/catalog";
import { getStorefrontSettings } from "@/lib/services/settings";
import { HomeClient } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [products, settings] = await Promise.all([getStorefrontProducts(), getStorefrontSettings()]);
  return <HomeClient products={products} settings={settings} />;
}
