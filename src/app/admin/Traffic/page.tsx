import Link from "next/link";
import { getAnalyticsReport } from "@/lib/services/analytics-users";

export const dynamic = "force-dynamic";

function pct(part: number, whole: number): string {
  if (!whole) return "-";
  return `${((part * 100) / whole).toFixed(1)}%`;
}

export default async function TrafficPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const todayStr = new Date().toISOString().slice(0, 10);
  const toDate = sp.to ? new Date(sp.to + "T00:00:00Z") : new Date(todayStr + "T00:00:00Z");
  const fromDate = sp.from ? new Date(sp.from + "T00:00:00Z") : toDate;

  const report = await getAnalyticsReport(fromDate <= toDate ? fromDate : toDate, toDate);

  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const last7 = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const last30 = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);

  const funnel = [
    { label: "Viewed a product", count: report.productViewers },
    { label: "Added to cart", count: report.addToCartVisitors },
    { label: "Opened checkout", count: report.checkoutVisitors },
    { label: "Order placed", count: report.orderPlacedVisitors },
  ];

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <h1 className="h4 fw-bold mb-0">
          Traffic ({report.from} to {report.to})
        </h1>
        <form method="get" className="d-flex flex-wrap gap-2 align-items-center">
          <Link href={`/admin/Traffic?from=${todayStr}&to=${todayStr}`} className="btn btn-sm btn-outline-dark">
            Today
          </Link>
          <Link href={`/admin/Traffic?from=${yesterday}&to=${yesterday}`} className="btn btn-sm btn-outline-dark">
            Yesterday
          </Link>
          <Link href={`/admin/Traffic?from=${last7}&to=${todayStr}`} className="btn btn-sm btn-outline-dark">
            Last 7 days
          </Link>
          <Link href={`/admin/Traffic?from=${last30}&to=${todayStr}`} className="btn btn-sm btn-outline-dark">
            Last 30 days
          </Link>
          <input
            type="date"
            name="from"
            defaultValue={report.from}
            className="form-control form-control-sm w-auto"
          />
          <input
            type="date"
            name="to"
            defaultValue={report.to}
            className="form-control form-control-sm w-auto"
          />
          <button type="submit" className="btn btn-sm btn-dark">
            Show
          </button>
        </form>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Unique visitors</div>
              <div className="fs-3 fw-bold">{report.totalUniqueVisitors}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Home page</div>
              <div className="fs-3 fw-bold">{report.home.uniqueVisitors}</div>
              <div className="text-muted small">{report.home.views} page views</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Shop page</div>
              <div className="fs-3 fw-bold">{report.shop.uniqueVisitors}</div>
              <div className="text-muted small">{report.shop.views} page views</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Cart page</div>
              <div className="fs-3 fw-bold">{report.cart.uniqueVisitors}</div>
              <div className="text-muted small">{report.cart.views} page views</div>
            </div>
          </div>
        </div>
      </div>

      {/* Funnel */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-header bg-transparent border-0 py-3">
          <h5 className="mb-0 fw-bold">Checkout funnel (unique visitors)</h5>
        </div>
        <div className="card-body">
          <table className="table align-middle mb-2">
            <thead className="table-light">
              <tr>
                <th>Step</th>
                <th>Visitors</th>
                <th>% of product viewers</th>
                <th>% of previous step</th>
              </tr>
            </thead>
            <tbody>
              {funnel.map((f, i) => (
                <tr key={f.label}>
                  <td>{f.label}</td>
                  <td className="fw-bold">{f.count}</td>
                  <td>{pct(f.count, report.productViewers)}</td>
                  <td>{i === 0 ? "-" : pct(f.count, funnel[i - 1].count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="small text-muted">
            Orders created in this period: <strong>{report.ordersCreated}</strong>
          </div>
        </div>
      </div>

      {/* Product views */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-header bg-transparent border-0 py-3">
          <h5 className="mb-0 fw-bold">Visitors per product</h5>
        </div>
        <div className="table-responsive p-3 pt-0">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Product</th>
                <th>Visitors</th>
                <th>Page views</th>
                <th>Added to cart</th>
              </tr>
            </thead>
            <tbody>
              {report.products.map((p) => (
                <tr key={p.productId}>
                  <td>
                    <Link href={`/shop/${p.productId}`} target="_blank">
                      {p.productName}
                    </Link>
                  </td>
                  <td className="fw-bold">{p.uniqueVisitors}</td>
                  <td>{p.views}</td>
                  <td>{p.addToCartVisitors}</td>
                </tr>
              ))}
              {report.products.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-muted py-3">
                    No product views in this period.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
