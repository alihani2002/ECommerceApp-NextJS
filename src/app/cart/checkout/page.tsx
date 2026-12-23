import { getShippingRates } from "@/lib/services/settings";
import { CheckoutFormClient } from "@/components/CheckoutFormClient";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const shippingRates = await getShippingRates(false);
  return <CheckoutFormClient mode="cart" shippingRates={shippingRates} />;
}
