import { getStorefrontCategories, getStorefrontProducts } from "@/lib/services/catalog";
import { ShopClient } from "@/components/ShopClient";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop Hoodies, Oversized T-shirts & Streetwear",
  description:
    "Browse all hoodies, oversized t-shirts and streetwear. Premium fabrics, cash on delivery and fast shipping across Egypt.",
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; categoryIds?: string; search?: string }>;
}) {
  const sp = await searchParams;
  const [products, categories] = await Promise.all([getStorefrontProducts(), getStorefrontCategories()]);
  const catParam = sp.category || sp.categoryIds;
  const initialCat = catParam && !isNaN(Number(catParam)) ? Number(catParam) : null;

  return (
    <ShopClient
      products={products}
      categories={categories}
      initialCategoryId={initialCat}
      initialSearch={sp.search || ""}
    />
  );
}
