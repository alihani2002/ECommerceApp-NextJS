import { getAllCategories } from "@/lib/services/catalog";
import { ManageCategoriesClient } from "@/components/admin/ManageCategoriesClient";

export const dynamic = "force-dynamic";

export default async function ManageCategoriesPage() {
  const categories = await getAllCategories(true);
  return <ManageCategoriesClient categories={categories} />;
}
