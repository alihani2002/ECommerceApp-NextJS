import { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProductById } from "@/lib/services/catalog";
import { ProductDetailsClient } from "@/components/ProductDetailsClient";

export const dynamic = "force-dynamic";

// Shared by generateMetadata and the page, so the product is loaded once.
const loadProduct = cache(getProductById);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const numId = Number(id);
  if (isNaN(numId)) return { title: "Product Not Found" };
  const product = await loadProduct(numId);
  if (!product) return { title: "Product Not Found" };

  return {
    title: product.Name,
    description: product.Description || product.Name,
    openGraph: {
      title: product.Name,
      description: product.Description || product.Name,
      images: product.Images[0]?.ImageUrl ? [product.Images[0].ImageUrl] : [],
    },
  };
}

export default async function ProductDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numId = Number(id);
  if (isNaN(numId)) notFound();

  const product = await loadProduct(numId);
  if (!product) notFound();

  return <ProductDetailsClient product={product} />;
}
