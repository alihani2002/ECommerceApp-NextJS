import { getAllProducts } from "@/lib/services/catalog";
import { getSiteSettings } from "@/lib/services/settings";
import { HomeClient } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [products, settings] = await Promise.all([getAllProducts(true), getSiteSettings()]);
  return <HomeClient products={products} settings={settings} />;
}
