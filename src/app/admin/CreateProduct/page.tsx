import { getAllCategories } from "@/lib/services/catalog";
import { ProductEditorClient } from "@/components/admin/ProductEditorClient";

export const dynamic = "force-dynamic";

export default async function CreateProductPage() {
  const categories = await getAllCategories(false);
  return <ProductEditorClient categories={categories} />;
}
