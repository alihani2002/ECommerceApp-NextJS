import { notFound } from "next/navigation";
import { getShippingRates } from "@/lib/services/settings";
import { getProductById } from "@/lib/services/catalog";
import { CheckoutFormClient } from "@/components/CheckoutFormClient";

export const dynamic = "force-dynamic";

export default async function BuyNowPage({
  searchParams,
}: {
  searchParams: Promise<{ productId?: string; sizeId?: string }>;
}) {
  const sp = await searchParams;
  const productId = Number(sp.productId);
  if (!productId || isNaN(productId)) notFound();

  const [product, shippingRates] = await Promise.all([
    getProductById(productId),
    getShippingRates(false),
  ]);
  if (!product) notFound();

  const sizeId = sp.sizeId && !isNaN(Number(sp.sizeId)) ? Number(sp.sizeId) : null;
  return (
    <CheckoutFormClient
      mode="buyNow"
      shippingRates={shippingRates}
      buyNowProduct={product}
      buyNowSizeId={sizeId}
    />
  );
}
