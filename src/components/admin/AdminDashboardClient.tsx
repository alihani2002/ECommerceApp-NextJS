"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Filler,
  Tooltip,
} from "chart.js";
import { Line, Bar } from "react-chartjs-2";
import type { Order } from "@/types";
import { OrderStatus, OrderStatusLabels } from "@/types";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Filler, Tooltip);

export interface ChartSeriesPoint {
  label: string;
  value: number;
}

type PeriodKey = "daily" | "weekly" | "monthly" | "yearly";

export function AdminDashboardClient({
  brandName,
  totalSales,
  totalOrders,
  totalProducts,
  totalCategories,
  totalUsers,
  visitorsToday,
  visitorsAllTime,
  activeOrders,
  dailyData,
  weeklyData,
  monthlyData,
  yearlyData,
}: {
  brandName: string;
  totalSales: number;
  totalOrders: number;
  totalProducts: number;
  totalCategories: number;
  totalUsers: number;
  visitorsToday: number;
  visitorsAllTime: number;
  activeOrders: Order[];
  dailyData: ChartSeriesPoint[];
  weeklyData: ChartSeriesPoint[];
  monthlyData: ChartSeriesPoint[];
  yearlyData: ChartSeriesPoint[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [period, setPeriod] = useState<PeriodKey>("daily");
  const [orderSearch, setOrderSearch] = useState("");

  async function handleOrderAction(id: number, action: string) {
    if (action === "cancel" && !confirm("Cancel this order?")) return;
    if (action === "delete" && !confirm("Permanently delete this order?")) return;

    setBusyId(id);
    try {
      await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    if (!q) return activeOrders;
    return activeOrders.filter((o) => {
      const name = `${o.FirstName || ""} ${o.LastName || ""} ${o.UserName || ""}`.toLowerCase();
      return (
        String(o.Id).includes(q) ||
        name.includes(q) ||
        (o.RequiredPhoneNumber || "").toLowerCase().includes(q)
      );
    });
  }, [activeOrders, orderSearch]);

  const activeSeries =
    period === "daily"
      ? dailyData
      : period === "weekly"
      ? weeklyData
      : period === "monthly"
      ? monthlyData
      : yearlyData;

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "#4A1C2B",
        padding: 10,
        cornerRadius: 10,
      },
    },
    scales: {
      x: { grid: { display: false } },
      y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: "rgba(200,75,112,0.08)" } },
    },
  };

  const avgOrderValue = totalOrders > 0 ? Math.round(totalSales / totalOrders) : 0;

  return (
    <div className="d-flex flex-column gap-4">
      {/* Luxury Rose Hero Banner */}
      <div className="po-admin-hero p-4 p-md-5">
        <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
          <div>
            <span
              className="badge rounded-pill mb-2 px-3 py-2"
              style={{ background: "rgba(255,255,255,0.18)", fontSize: "0.75rem", letterSpacing: "0.08em" }}
            >
              <i className="bi bi-stars me-1"></i> LIVE STORE OVERVIEW
            </span>
            <h1 className="display-6 mb-1 fw-bold">{brandName} Control Center</h1>
            <p className="mb-0 opacity-75" style={{ maxWidth: 560 }}>
              Monitor sales, fulfill customer orders, manage your watch collection, and track storefront performance in real time.
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <Link href="/admin/CreateProduct" className="btn btn-light px-4 py-2 fw-semibold" style={{ color: "#7A233E" }}>
              <i className="bi bi-plus-circle me-2"></i>Add Watch
            </Link>
            <Link
              href="/admin/SiteSettings"
              className="btn px-4 py-2 fw-semibold"
              style={{ background: "rgba(255,255,255,0.16)", color: "#fff", border: "1px solid rgba(255,255,255,0.35)" }}
            >
              <i className="bi bi-sliders me-2"></i>Store Settings
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="row g-3 g-md-4">
        <div className="col-sm-6 col-xl-3">
          <div className="po-kpi-card p-4 h-100">
            <div className="d-flex align-items-start justify-content-between gap-2">
              <div>
                <div className="text-muted text-uppercase fw-bold small mb-2" style={{ fontSize: "0.72rem", letterSpacing: "0.08em" }}>
                  Total Revenue
                </div>
                <h3 className="mb-1 fw-bold" style={{ fontSize: "1.85rem", color: "#C84B70" }}>
                  {Math.round(totalSales).toLocaleString()} <span className="fs-6 fw-normal text-muted">EGP</span>
                </h3>
                <small className="text-muted">Avg order: {avgOrderValue.toLocaleString()} EGP</small>
              </div>
              <div className="po-kpi-icon" style={{ background: "#FDE8EC", color: "#C84B70" }}>
                <i className="bi bi-cash-coin"></i>
              </div>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="po-kpi-card p-4 h-100" style={{ animationDelay: "0.06s" }}>
            <div className="d-flex align-items-start justify-content-between gap-2">
              <div>
                <div className="text-muted text-uppercase fw-bold small mb-2" style={{ fontSize: "0.72rem", letterSpacing: "0.08em" }}>
                  Total Orders
                </div>
                <h3 className="mb-1 fw-bold" style={{ fontSize: "1.85rem" }}>{totalOrders}</h3>
                <small className="text-muted">
                  <span className="fw-semibold" style={{ color: "#C84B70" }}>{activeOrders.length}</span> active right now
                </small>
              </div>
              <div className="po-kpi-icon" style={{ background: "#F3E8FF", color: "#7E22CE" }}>
                <i className="bi bi-bag-heart-fill"></i>
              </div>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="po-kpi-card p-4 h-100" style={{ animationDelay: "0.12s" }}>
            <div className="d-flex align-items-start justify-content-between gap-2">
              <div>
                <div className="text-muted text-uppercase fw-bold small mb-2" style={{ fontSize: "0.72rem", letterSpacing: "0.08em" }}>
                  Watch Catalog
                </div>
                <h3 className="mb-1 fw-bold" style={{ fontSize: "1.85rem" }}>{totalProducts}</h3>
                <small className="text-muted">Across {totalCategories} categories</small>
              </div>
              <div className="po-kpi-icon" style={{ background: "#FEF3C7", color: "#B45309" }}>
                <i className="bi bi-watch"></i>
              </div>
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="po-kpi-card p-4 h-100" style={{ animationDelay: "0.18s" }}>
            <div className="d-flex align-items-start justify-content-between gap-2">
              <div>
                <div className="text-muted text-uppercase fw-bold small mb-2" style={{ fontSize: "0.72rem", letterSpacing: "0.08em" }}>
                  Store Traffic
                </div>
                <h3 className="mb-1 fw-bold" style={{ fontSize: "1.85rem" }}>{visitorsToday}</h3>
                <small className="text-muted">
                  All-time: <strong>{visitorsAllTime.toLocaleString()}</strong> · {totalUsers} users
                </small>
              </div>
              <div className="po-kpi-icon" style={{ background: "#DCFCE7", color: "#15803D" }}>
                <i className="bi bi-people-fill"></i>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Analytics Chart + Quick Actions */}
      <div className="row g-4">
        <div className="col-lg-8">
          <div className="card h-100 p-3 p-md-4">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <div>
                <h5 className="mb-0">Orders Performance</h5>
                <small className="text-muted">Order volume trend over selected period</small>
              </div>
              <div className="d-flex flex-wrap gap-1">
                {(
                  [
                    ["daily", "30 Days"],
                    ["weekly", "12 Weeks"],
                    ["monthly", "12 Months"],
                    ["yearly", "5 Years"],
                  ] as [PeriodKey, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPeriod(key)}
                    className={`po-chart-tab ${period === key ? "active" : ""}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ height: 290 }}>
              {period === "daily" ? (
                <Line
                  options={chartOptions}
                  data={{
                    labels: activeSeries.map((d) => d.label),
                    datasets: [
                      {
                        data: activeSeries.map((d) => d.value),
                        borderColor: "#C84B70",
                        backgroundColor: "rgba(232, 122, 154, 0.22)",
                        pointBackgroundColor: "#7A233E",
                        pointRadius: 3,
                        fill: true,
                        tension: 0.35,
                      },
                    ],
                  }}
                />
              ) : (
                <Bar
                  options={chartOptions}
                  data={{
                    labels: activeSeries.map((d) => d.label),
                    datasets: [
                      {
                        data: activeSeries.map((d) => d.value),
                        backgroundColor: "#E87A9A",
                        hoverBackgroundColor: "#C84B70",
                        borderRadius: 8,
                      },
                    ],
                  }}
                />
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="d-flex flex-column gap-3 h-100">
            <Link href="/admin/ManageOrders" className="po-quick-card text-decoration-none text-reset p-3 d-flex align-items-center justify-content-between">
              <div className="d-flex align-items-center gap-3">
                <span className="po-kpi-icon" style={{ width: 44, height: 44, background: "#FDE8EC", color: "#C84B70", fontSize: "1.1rem" }}>
                  <i className="bi bi-bag-check"></i>
                </span>
                <div>
                  <div className="fw-bold">Manage Orders</div>
                  <small className="text-muted">Confirm, ship & track orders</small>
                </div>
              </div>
              <i className="bi bi-arrow-right po-quick-arrow text-muted"></i>
            </Link>

            <Link href="/admin/ManageProducts" className="po-quick-card text-decoration-none text-reset p-3 d-flex align-items-center justify-content-between">
              <div className="d-flex align-items-center gap-3">
                <span className="po-kpi-icon" style={{ width: 44, height: 44, background: "#FEF3C7", color: "#B45309", fontSize: "1.1rem" }}>
                  <i className="bi bi-watch"></i>
                </span>
                <div>
                  <div className="fw-bold">Watch Inventory</div>
                  <small className="text-muted">Edit prices, photos & stock</small>
                </div>
              </div>
              <i className="bi bi-arrow-right po-quick-arrow text-muted"></i>
            </Link>

            <Link href="/admin/ManageCoupons" className="po-quick-card text-decoration-none text-reset p-3 d-flex align-items-center justify-content-between">
              <div className="d-flex align-items-center gap-3">
                <span className="po-kpi-icon" style={{ width: 44, height: 44, background: "#F3E8FF", color: "#7E22CE", fontSize: "1.1rem" }}>
                  <i className="bi bi-ticket-perforated"></i>
                </span>
                <div>
                  <div className="fw-bold">Discount Codes</div>
                  <small className="text-muted">Create promos & seasonal sales</small>
                </div>
              </div>
              <i className="bi bi-arrow-right po-quick-arrow text-muted"></i>
            </Link>

            <Link href="/admin/MetaCommerce" className="po-quick-card text-decoration-none text-reset p-3 d-flex align-items-center justify-content-between">
              <div className="d-flex align-items-center gap-3">
                <span className="po-kpi-icon" style={{ width: 44, height: 44, background: "#DCFCE7", color: "#15803D", fontSize: "1.1rem" }}>
                  <i className="bi bi-meta"></i>
                </span>
                <div>
                  <div className="fw-bold">Meta & Marketing</div>
                  <small className="text-muted">Catalog feed & Pixel events</small>
                </div>
              </div>
              <i className="bi bi-arrow-right po-quick-arrow text-muted"></i>
            </Link>
          </div>
        </div>
      </div>

      {/* Active Orders Table */}
      <div className="card overflow-hidden">
        <div className="p-3 p-md-4 d-flex flex-wrap justify-content-between align-items-center gap-3 border-bottom" style={{ borderColor: "#F5D5DF" }}>
          <div>
            <h5 className="mb-0">Active Orders ({filteredOrders.length})</h5>
            <small className="text-muted">Orders awaiting confirmation, shipping, or delivery</small>
          </div>
          <div className="d-flex align-items-center gap-2">
            <input
              type="search"
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="Search ID, name, phone..."
              className="form-control form-control-sm"
              style={{ width: 220 }}
            />
            <button type="button" onClick={() => router.refresh()} className="btn btn-sm btn-outline-secondary px-3">
              <i className="bi bi-arrow-clockwise me-1"></i>Refresh
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th className="ps-4">Order</th>
                <th>Customer</th>
                <th>Date</th>
                <th>Total</th>
                <th>Status</th>
                <th>Seen</th>
                <th className="pe-4 text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => {
                const custName =
                  `${order.FirstName || ""} ${order.LastName || ""}`.trim() || order.UserName || "Guest";
                const badgeStyle =
                  order.Status === OrderStatus.Pending
                    ? { background: "#FEF3C7", color: "#92400E" }
                    : order.Status === OrderStatus.Shipped
                    ? { background: "#E0E7FF", color: "#3730A3" }
                    : order.Status === OrderStatus.Delivered
                    ? { background: "#DCFCE7", color: "#166534" }
                    : order.Status === OrderStatus.Cancelled
                    ? { background: "#FEE2E2", color: "#991B1B" }
                    : { background: "#FDE8EC", color: "#9D174D" };

                return (
                  <tr key={order.Id}>
                    <td className="ps-4 fw-bold" style={{ color: "#C84B70" }}>#{order.Id}</td>
                    <td>
                      <div className="fw-semibold">{custName}</div>
                      <small className="text-muted">{order.RequiredPhoneNumber}</small>
                    </td>
                    <td className="text-muted small">
                      {new Date(order.OrderDate).toISOString().slice(0, 16).replace("T", " ")}
                    </td>
                    <td className="fw-bold">{Math.round(order.TotalAmount).toLocaleString()} EGP</td>
                    <td>
                      <span className="badge rounded-pill px-3 py-2 fw-semibold" style={badgeStyle}>
                        {OrderStatusLabels[order.Status]}
                      </span>
                    </td>
                    <td>
                      {order.IsSeenByAdmin ? (
                        <i className="bi bi-check-circle-fill text-success" title="Seen"></i>
                      ) : (
                        <span className="badge rounded-pill" style={{ background: "#C84B70" }}>New</span>
                      )}
                    </td>
                    <td className="pe-4">
                      <div className="d-flex flex-wrap justify-content-end gap-1">
                        <Link href={`/admin/OrderDetails/${order.Id}`} className="btn btn-sm btn-outline-secondary">
                          Details
                        </Link>
                        {order.Status === OrderStatus.Pending && (
                          <button
                            type="button"
                            disabled={busyId === order.Id}
                            onClick={() => handleOrderAction(order.Id, "confirm")}
                            className="btn btn-sm btn-primary"
                          >
                            Confirm
                          </button>
                        )}
                        {(order.Status === OrderStatus.Pending || order.Status === OrderStatus.Seen) && (
                          <button
                            type="button"
                            disabled={busyId === order.Id}
                            onClick={() => handleOrderAction(order.Id, "ship")}
                            className="btn btn-sm btn-outline-primary"
                          >
                            Ship
                          </button>
                        )}
                        {order.Status === OrderStatus.Shipped && (
                          <button
                            type="button"
                            disabled={busyId === order.Id}
                            onClick={() => handleOrderAction(order.Id, "deliver")}
                            className="btn btn-sm btn-primary"
                          >
                            Deliver
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === order.Id}
                          onClick={() => handleOrderAction(order.Id, "cancel")}
                          className="btn btn-sm btn-outline-warning"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={busyId === order.Id}
                          onClick={() => handleOrderAction(order.Id, "delete")}
                          className="btn btn-sm btn-outline-danger"
                        >
                          <i className="bi bi-trash"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-5">
                    <i className="bi bi-inbox fs-2 d-block mb-2 opacity-50"></i>
                    No active orders match your filter.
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
