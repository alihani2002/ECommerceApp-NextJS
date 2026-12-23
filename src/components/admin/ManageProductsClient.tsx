"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Product } from "@/types";
import { isDiscountActive } from "@/types";

export function ManageProductsClient({ products }: { products: Product[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<number | null>(null);

  async function handleDelete(id: number) {
    if (!confirm("Are you sure you want to delete this product?")) return;
    setBusyId(id);
    try {
      await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id }),
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h3 mb-0 fw-bold">Manage Products</h1>
        <Link href="/admin/CreateProduct" className="btn btn-primary">
          <i className="bi bi-plus-lg me-1"></i>Create New
        </Link>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="table-responsive p-3">
          <table className="table table-bordered table-striped align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Image</th>
                <th>Name</th>
                <th>Price</th>
                <th>Sizes</th>
                <th>Stock</th>
                <th>Category</th>
                <th>Order</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((item) => {
                const imgUrl = item.Images[0]?.ImageUrl;
                const promo = isDiscountActive(item.DiscountPercentage, item.DiscountExpiryDate);
                return (
                  <tr key={item.Id}>
                    <td>
                      {imgUrl ? (
                        <img
                          src={imgUrl}
                          alt={item.Name}
                          className="rounded"
                          style={{ width: 50, height: 50, objectFit: "cover" }}
                        />
                      ) : (
                        <span className="text-muted small">No Image</span>
                      )}
                    </td>
                    <td className="fw-bold">
                      {item.Name}
                      {!item.IsActive && <span className="badge bg-secondary ms-2">Draft/Hidden</span>}
                      {item.HasFreeShipping && <span className="badge bg-success ms-2">Free Ship</span>}
                    </td>
                    <td>
                      {Math.round(Number(item.BasePrice ?? 0))} L.E
                      {promo && (
                        <div className="text-success small fw-bold">
                          -{Math.round(Number(item.DiscountPercentage))}% OFF
                        </div>
                      )}
                    </td>
                    <td>
                      {item.Sizes.length > 0 ? (
                        <div className="d-flex flex-wrap gap-1">
                          {item.Sizes.map((s) => (
                            <span key={s.Id} className="badge bg-dark">
                              {s.SizeName}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="badge bg-secondary">No sizes</span>
                      )}
                    </td>
                    <td>
                      {!item.TrackInventory ? (
                        <span className="badge bg-info text-dark">Unlimited</span>
                      ) : item.Stock < 10 ? (
                        <span className="badge bg-danger">{item.Stock}</span>
                      ) : (
                        <span className="badge bg-success">{item.Stock}</span>
                      )}
                    </td>
                    <td>{item.CategoryName || "-"}</td>
                    <td>{item.DisplayOrder}</td>
                    <td>
                      <div className="d-flex gap-1">
                        <Link href={`/admin/EditProduct/${item.Id}`} className="btn btn-sm btn-outline-secondary">
                          Edit
                        </Link>
                        <button
                          type="button"
                          disabled={busyId === item.Id}
                          onClick={() => handleDelete(item.Id)}
                          className="btn btn-sm btn-outline-danger"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {products.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center text-muted py-4">
                    No products yet. Click &quot;Create New&quot; to add your first product.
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
