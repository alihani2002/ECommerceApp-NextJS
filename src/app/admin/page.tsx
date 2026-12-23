import { getAllOrders } from "@/lib/services/orders";
import { getAllCategories, getAllProducts } from "@/lib/services/catalog";
import { getAllUsers, getVisitorCounts } from "@/lib/services/analytics-users";
import { getSiteSettings } from "@/lib/services/settings";
import { OrderStatus } from "@/types";
import { AdminDashboardClient, type ChartSeriesPoint } from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const [orders, products, categories, users, visitors, settings] = await Promise.all([
    getAllOrders(),
    getAllProducts(false),
    getAllCategories(false),
    getAllUsers(),
    getVisitorCounts(),
    getSiteSettings(),
  ]);

  const totalSales = orders
    .filter((o) => o.Status !== OrderStatus.Cancelled)
    .reduce((sum, o) => sum + Number(o.TotalAmount || 0), 0);

  const activeOrders = orders.filter(
    (o) => o.Status !== OrderStatus.Delivered && o.Status !== OrderStatus.Cancelled
  );

  const now = new Date();

  // 1. Daily (last 30 days)
  const dailyData: ChartSeriesPoint[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
    const count = orders.filter((o) => new Date(o.OrderDate).toISOString().slice(0, 10) === key).length;
    dailyData.push({ label, value: count });
  }

  // 2. Weekly (last 12 weeks)
  const weeklyData: ChartSeriesPoint[] = [];
  for (let i = 11; i >= 0; i--) {
    const end = new Date(now.getTime() - i * 7 * 86400000);
    const start = new Date(end.getTime() - 6 * 86400000);
    const count = orders.filter((o) => {
      const t = new Date(o.OrderDate).getTime();
      return t >= start.getTime() && t <= end.getTime() + 86400000;
    }).length;
    weeklyData.push({ label: `W-${i + 1}`, value: count });
  }

  // 3. Monthly (last 12 months)
  const monthlyData: ChartSeriesPoint[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const m = d.getMonth();
    const y = d.getFullYear();
    const label = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
    const count = orders.filter((o) => {
      const od = new Date(o.OrderDate);
      return od.getMonth() === m && od.getFullYear() === y;
    }).length;
    monthlyData.push({ label, value: count });
  }

  // 4. Yearly (last 5 years)
  const yearlyData: ChartSeriesPoint[] = [];
  for (let i = 4; i >= 0; i--) {
    const y = now.getFullYear() - i;
    const count = orders.filter((o) => new Date(o.OrderDate).getFullYear() === y).length;
    yearlyData.push({ label: String(y), value: count });
  }

  return (
    <AdminDashboardClient
      brandName={settings.BrandName || "Agha Clothes"}
      totalSales={totalSales}
      totalOrders={orders.length}
      totalProducts={products.length}
      totalCategories={categories.length}
      totalUsers={users.length}
      visitorsToday={visitors.today}
      visitorsAllTime={visitors.allTime}
      activeOrders={activeOrders}
      dailyData={dailyData}
      weeklyData={weeklyData}
      monthlyData={monthlyData}
      yearlyData={yearlyData}
    />
  );
}
