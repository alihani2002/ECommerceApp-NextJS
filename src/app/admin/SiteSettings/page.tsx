import { getSiteSettings, getShippingRates } from "@/lib/services/settings";
import { SiteSettingsClient } from "@/components/admin/SiteSettingsClient";

export const dynamic = "force-dynamic";

export default async function SiteSettingsPage() {
  const [settings, shippingRates] = await Promise.all([
    getSiteSettings(),
    getShippingRates(true),
  ]);
  return <SiteSettingsClient settings={settings} shippingRates={shippingRates} />;
}
