import { getAllProducts } from "@/lib/services/catalog";
import { ManageProductsClient } from "@/components/admin/ManageProductsClient";

export const dynamic = "force-dynamic";

export default async function ManageProductsPage() {
  const products = await getAllProducts(false);
  return <ManageProductsClient products={products} />;
}
