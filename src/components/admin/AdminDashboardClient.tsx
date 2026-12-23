"use client";

import React, { useState } from "react";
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

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: { beginAtZero: true, ticks: { precision: 0 } },
    },
  };

  return (
    <>
      <div className="row g-4 mb-4">
        <div className="col-12">
          <div className="card border-0 shadow-sm bg-dark text-white">
            <div className="card-body d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 py-3">
              <div>
                <h1 className="h4 mb-1">{brandName} control center</h1>
                <p className="mb-0 text-white-50">
                  Manage your clothing catalog, inventory, orders, sales and brand settings.
                </p>
              </div>
              <div className="d-flex gap-2">
                <Link href="/admin/CreateProduct" className="btn btn-light">
                  <i className="bi bi-plus-lg me-1"></i>Add product
                </Link>
                <Link href="/admin/SiteSettings" className="btn btn-outline-light">
                  <i className="bi bi-gear me-1"></i>Store settings
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="col-xl-3 col-md-6">
          <div className="card h-100 border-0 shadow-sm border-start border-success border-5">
            <div className="card-body">
              <div className="d-flex align-items-center justify-content-between">
                <div>
                  <h6 className="text-muted text-uppercase small fw-bold mb-2">Total Sales</h6>
                  <h3 className="mb-0 fw-bold text-success">
                    {Math.round(totalSales).toLocaleString()}{" "}
                    <span className="fs-6 fw-normal text-muted">L.E</span>
                  </h3>
                </div>
                <div className="bg-success bg-opacity-10 text-success rounded-3 p-3">
                  <i className="bi bi-cash-stack fs-3"></i>
                </div>
              </div>
              <div className="mt-3 text-muted small">
                <i className="bi bi-check-circle-fill text-success me-1"></i>Excluding cancelled orders
              </div>
            </div>
          </div>
        </div>

        <div className="col-xl-3 col-md-6">
          <div className="card h-100 border-0 shadow-sm border-start border-primary border-5">
            <div className="card-body">
              <div className="d-flex align-items-center justify-content-between">
                <div>
                  <h6 className="text-muted text-uppercase small fw-bold mb-2">Total Orders</h6>
                  <h3 className="mb-0 fw-bold">{totalOrders}</h3>
                </div>
                <div className="bg-primary bg-opacity-10 text-primary rounded-3 p-3">
                  <i className="bi bi-cart-check fs-3"></i>
                </div>
              </div>
              <div className="mt-3 text-muted small">Active: {activeOrders.length} orders</div>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-sm-6">
          <div className="card h-100 border-0 shadow-sm">
            <div className="card-body">
              <h6 className="text-muted text-uppercase small fw-bold mb-2">Products</h6>
              <h3 className="mb-0 fw-bold">{totalProducts}</h3>
              <div className="mt-3 text-muted small">Categories: {totalCategories}</div>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-sm-6">
          <div className="card h-100 border-0 shadow-sm">
            <div className="card-body">
              <h6 className="text-muted text-uppercase small fw-bold mb-2">Customers</h6>
              <h3 className="mb-0 fw-bold">{totalUsers}</h3>
              <div className="mt-3 text-muted small">Registered users</div>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-sm-12">
          <div className="card h-100 border-0 shadow-sm">
            <div className="card-body">
              <h6 className="text-muted text-uppercase small fw-bold mb-2">Traffic</h6>
              <div className="d-flex justify-content-between border-bottom pb-1 mb-1">
                <span className="small text-muted">Today</span>
                <strong>{visitorsToday}</strong>
              </div>
              <div className="d-flex justify-content-between">
                <span className="small text-muted">All Time</span>
                <strong>{visitorsAllTime}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Workspace Links */}
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <Link href="/admin/ManageOrders" className="card border-0 shadow-sm text-decoration-none text-reset p-3 h-100">
            <div className="d-flex align-items-center gap-3">
              <span className="bg-primary bg-opacity-10 text-primary rounded-3 p-2">
                <i className="bi bi-bag-check fs-5"></i>
              </span>
              <div>
                <strong>Orders</strong>
                <small className="d-block text-muted">Review and fulfill orders</small>
              </div>
            </div>
          </Link>
        </div>
        <div className="col-sm-6 col-xl-3">
          <Link href="/admin/ManageProducts" className="card border-0 shadow-sm text-decoration-none text-reset p-3 h-100">
            <div className="d-flex align-items-center gap-3">
              <span className="bg-success bg-opacity-10 text-success rounded-3 p-2">
                <i className="bi bi-box-seam fs-5"></i>
              </span>
              <div>
                <strong>Products</strong>
                <small className="d-block text-muted">Catalog and inventory</small>
              </div>
            </div>
          </Link>
        </div>
        <div className="col-sm-6 col-xl-3">
          <Link href="/admin/ManageCoupons" className="card border-0 shadow-sm text-decoration-none text-reset p-3 h-100">
            <div className="d-flex align-items-center gap-3">
              <span className="bg-warning bg-opacity-10 text-warning rounded-3 p-2">
                <i className="bi bi-ticket-perforated fs-5"></i>
              </span>
              <div>
                <strong>Discounts</strong>
                <small className="d-block text-muted">Offers and coupon codes</small>
              </div>
            </div>
          </Link>
        </div>
        <div className="col-sm-6 col-xl-3">
          <Link href="/admin/MetaCommerce" className="card border-0 shadow-sm text-decoration-none text-reset p-3 h-100">
            <div className="d-flex align-items-center gap-3">
              <span className="bg-info bg-opacity-10 text-info rounded-3 p-2">
                <i className="bi bi-meta fs-5"></i>
              </span>
              <div>
                <strong>Marketing</strong>
                <small className="d-block text-muted">Meta catalog and ad links</small>
              </div>
            </div>
          </Link>
        </div>
      </div>

      {/* Charts */}
      <div className="row g-4 mb-4">
        <div className="col-md-6 col-lg-3">
          <div className="card h-100 border-0 shadow-sm">
            <div className="card-header bg-transparent border-0 fw-bold">Daily Orders (30d)</div>
            <div className="card-body" style={{ height: 220 }}>
              <Line
                options={chartOptions}
                data={{
                  labels: dailyData.map((d) => d.label),
                  datasets: [
                    {
                      data: dailyData.map((d) => d.value),
                      borderColor: "#0d6efd",
                      backgroundColor: "rgba(13,110,253,0.15)",
                      fill: true,
                      tension: 0.3,
                    },
                  ],
                }}
              />
            </div>
          </div>
        </div>
        <div className="col-md-6 col-lg-3">
          <div className="card h-100 border-0 shadow-sm">
            <div className="card-header bg-transparent border-0 fw-bold">Weekly Orders (12w)</div>
            <div className="card-body" style={{ height: 220 }}>
              <Bar
                options={chartOptions}
                data={{
                  labels: weeklyData.map((d) => d.label),
                  datasets: [{ data: weeklyData.map((d) => d.value), backgroundColor: "#198754" }],
                }}
              />
            </div>
          </div>
        </div>
        <div className="col-md-6 col-lg-3">
          <div className="card h-100 border-0 shadow-sm">
            <div className="card-header bg-transparent border-0 fw-bold">Monthly Orders (12m)</div>
            <div className="card-body" style={{ height: 220 }}>
              <Bar
                options={chartOptions}
                data={{
                  labels: monthlyData.map((d) => d.label),
                  datasets: [{ data: monthlyData.map((d) => d.value), backgroundColor: "#ffc107" }],
                }}
              />
            </div>
          </div>
        </div>
        <div className="col-md-6 col-lg-3">
          <div className="card h-100 border-0 shadow-sm">
            <div className="card-header bg-transparent border-0 fw-bold">Yearly Orders (5y)</div>
            <div className="card-body" style={{ height: 220 }}>
              <Bar
                options={chartOptions}
                data={{
                  labels: yearlyData.map((d) => d.label),
                  datasets: [{ data: yearlyData.map((d) => d.value), backgroundColor: "#0dcaf0" }],
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Active Orders Table */}
      <div className="card border-0 shadow-sm">
        <div className="card-header bg-transparent border-0 py-3 d-flex justify-content-between align-items-center">
          <h5 className="mb-0 fw-bold">Active Orders ({activeOrders.length})</h5>
          <button type="button" onClick={() => router.refresh()} className="btn btn-sm btn-outline-secondary">
            <i className="bi bi-arrow-clockwise me-1"></i>Refresh
          </button>
        </div>
        <div className="table-responsive p-3 pt-0">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>ID</th>
                <th>Customer</th>
                <th>Date</th>
                <th>Total</th>
                <th>Status</th>
                <th>Seen</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {activeOrders.map((order) => {
                const custName =
                  `${order.FirstName || ""} ${order.LastName || ""}`.trim() || order.UserName || "Guest";
                const badgeClass =
                  order.Status === OrderStatus.Pending
                    ? "bg-warning text-dark"
                    : order.Status === OrderStatus.Shipped
                    ? "bg-primary"
                    : order.Status === OrderStatus.Delivered
                    ? "bg-success"
                    : order.Status === OrderStatus.Cancelled
                    ? "bg-danger"
                    : "bg-info";

                return (
                  <tr key={order.Id}>
                    <td className="fw-bold">#{order.Id}</td>
                    <td>
                      <div>{custName}</div>
                      <small className="text-muted">{order.RequiredPhoneNumber}</small>
                    </td>
                    <td>{new Date(order.OrderDate).toISOString().slice(0, 16).replace("T", " ")}</td>
                    <td className="fw-bold">{Math.round(order.TotalAmount)} L.E</td>
                    <td>
                      <span className={`badge ${badgeClass}`}>{OrderStatusLabels[order.Status]}</span>
                    </td>
                    <td>
                      {order.IsSeenByAdmin ? (
                        <i className="bi bi-check-circle-fill text-success"></i>
                      ) : (
                        <i className="bi bi-exclamation-circle-fill text-warning"></i>
                      )}
                    </td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        <Link href={`/admin/OrderDetails/${order.Id}`} className="btn btn-sm btn-outline-dark">
                          Details
                        </Link>
                        {order.Status === OrderStatus.Pending && (
                          <button
                            type="button"
                            disabled={busyId === order.Id}
                            onClick={() => handleOrderAction(order.Id, "confirm")}
                            className="btn btn-sm btn-success"
                          >
                            Confirm
                          </button>
                        )}
                        {(order.Status === OrderStatus.Pending || order.Status === OrderStatus.Seen) && (
                          <button
                            type="button"
                            disabled={busyId === order.Id}
                            onClick={() => handleOrderAction(order.Id, "ship")}
                            className="btn btn-sm btn-primary"
                          >
                            Ship
                          </button>
                        )}
                        {order.Status === OrderStatus.Shipped && (
                          <button
                            type="button"
                            disabled={busyId === order.Id}
                            onClick={() => handleOrderAction(order.Id, "deliver")}
                            className="btn btn-sm btn-success"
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
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {activeOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-4">
                    No active orders found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
