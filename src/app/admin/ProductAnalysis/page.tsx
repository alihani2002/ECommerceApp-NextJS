import { getAllOrders } from "@/lib/services/orders";
import { getAllProducts } from "@/lib/services/catalog";
import { OrderStatus } from "@/types";
import { ProductAnalysisClient, type ProductPerfRow } from "@/components/admin/ProductAnalysisClient";

export const dynamic = "force-dynamic";

export default async function ProductAnalysisPage() {
  const [orders, products] = await Promise.all([getAllOrders(), getAllProducts(false)]);

  const statsMap = new Map<number, { sold: number; revenue: number }>();
  for (const o of orders) {
    if (o.Status === OrderStatus.Cancelled) continue;
    for (const item of o.OrderItems) {
      const curr = statsMap.get(item.ProductId) || { sold: 0, revenue: 0 };
      curr.sold += Number(item.Quantity);
      curr.revenue += Number(item.Price) * Number(item.Quantity);
      statsMap.set(item.ProductId, curr);
    }
  }

  const rows: ProductPerfRow[] = products
    .map((p) => {
      const s = statsMap.get(p.Id);
      return {
        productId: p.Id,
        productName: p.Name,
        categoryName: p.CategoryName || "Uncategorized",
        totalSold: s?.sold || 0,
        totalRevenue: s?.revenue || 0,
        imageUrl: p.Images[0]?.ImageUrl || null,
      };
    })
    .sort((a, b) => b.totalSold - a.totalSold || b.totalRevenue - a.totalRevenue);

  return <ProductAnalysisClient rows={rows} />;
}
