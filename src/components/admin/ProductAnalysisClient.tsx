"use client";

import React from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

export interface ProductPerfRow {
  productId: number;
  productName: string;
  categoryName: string;
  totalSold: number;
  totalRevenue: number;
  imageUrl: string | null;
}

export function ProductAnalysisClient({ rows }: { rows: ProductPerfRow[] }) {
  const top5 = rows.slice(0, 5);

  return (
    <div>
      <h1 className="h3 mb-4 fw-bold">Product Performance Analytics</h1>

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-header bg-transparent border-0 fw-bold">Top 5 Selling Products</div>
        <div className="card-body" style={{ height: 280 }}>
          <Bar
            options={{
              responsive: true,
              maintainAspectRatio: false,
              indexAxis: "y",
              plugins: { legend: { display: false } },
              scales: { x: { beginAtZero: true, ticks: { precision: 0 } } },
            }}
            data={{
              labels: top5.map((r) => r.productName),
              datasets: [
                {
                  label: "Units Sold",
                  data: top5.map((r) => r.totalSold),
                  backgroundColor: "#0d6efd",
                  borderRadius: 4,
                },
              ],
            }}
          />
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="table-responsive p-3">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Total Sold</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.productId}>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      {r.imageUrl ? (
                        <img
                          src={r.imageUrl}
                          alt=""
                          className="rounded"
                          style={{ width: 40, height: 40, objectFit: "cover" }}
                        />
                      ) : (
                        <div
                          className="bg-light rounded d-flex align-items-center justify-content-center"
                          style={{ width: 40, height: 40 }}
                        >
                          <i className="bi bi-box-seam text-muted"></i>
                        </div>
                      )}
                      <span className="fw-bold">{r.productName}</span>
                    </div>
                  </td>
                  <td>
                    <span className="badge bg-light text-dark border">{r.categoryName}</span>
                  </td>
                  <td className="fw-bold">{r.totalSold}</td>
                  <td className="fw-bold text-success">{Math.round(r.totalRevenue).toLocaleString()} L.E</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
