import { getAllCoupons } from "@/lib/services/cart-coupons";
import { getAllProducts } from "@/lib/services/catalog";
import { ManageCouponsClient } from "@/components/admin/ManageCouponsClient";

export const dynamic = "force-dynamic";

export default async function ManageCouponsPage() {
  const [coupons, products] = await Promise.all([getAllCoupons(), getAllProducts(false)]);
  return <ManageCouponsClient coupons={coupons} products={products} />;
}
