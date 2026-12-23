import { notFound } from "next/navigation";
import { getAllCategories, getProductById } from "@/lib/services/catalog";
import { ProductEditorClient } from "@/components/admin/ProductEditorClient";

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numId = Number(id);
  if (isNaN(numId)) notFound();

  const [product, categories] = await Promise.all([
    getProductById(numId),
    getAllCategories(false),
  ]);
  if (!product) notFound();

  return <ProductEditorClient product={product} categories={categories} />;
}
