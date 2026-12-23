"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type { Coupon, Product } from "@/types";
import { DiscountType } from "@/types";

export function ManageCouponsClient({
  coupons,
  products,
}: {
  coupons: Coupon[];
  products: Product[];
}) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [type, setType] = useState<DiscountType>(DiscountType.Percentage);
  const [value, setValue] = useState("10");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
  const [isGlobal, setIsGlobal] = useState(true);
  const [productId, setProductId] = useState("");
  const [saving, setSaving] = useState(false);

  function openNew() {
    setEditingId(null);
    setCode("");
    setType(DiscountType.Percentage);
    setValue("10");
    setStartDate(new Date().toISOString().slice(0, 10));
    setEndDate(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
    setIsGlobal(true);
    setProductId("");
    setModalOpen(true);
  }

  function openEdit(c: Coupon) {
    setEditingId(c.Id);
    setCode(c.Code);
    setType(c.Type);
    setValue(String(c.Value));
    setStartDate(new Date(c.StartDate).toISOString().slice(0, 10));
    setEndDate(new Date(c.EndDate).toISOString().slice(0, 10));
    setIsGlobal(c.IsGlobal);
    setProductId(c.ProductId ? String(c.ProductId) : "");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          Id: editingId,
          Code: code,
          Type: Number(type),
          Value: Number(value),
          StartDate: startDate,
          EndDate: endDate + "T23:59:59Z",
          IsGlobal: isGlobal,
          ProductId: !isGlobal && productId ? Number(productId) : null,
          IsActive: true,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setModalOpen(false);
        router.refresh();
      } else {
        alert(data.message || "Error saving coupon");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(id: number) {
    await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle", id }),
    });
    router.refresh();
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h3 mb-0 fw-bold">Manage Coupons</h1>
        <button type="button" onClick={openNew} className="btn btn-primary">
          Create New Coupon
        </button>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="table-responsive p-3">
          <table className="table table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th>Status</th>
                <th>Applicability</th>
                <th>Duration</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((c) => {
                const expired = new Date(c.EndDate).getTime() <= Date.now();
                return (
                  <tr key={c.Id}>
                    <td className="fw-bold font-monospace">{c.Code}</td>
                    <td>{c.Type === DiscountType.Percentage ? `${c.Value}%` : `${Math.round(c.Value)} L.E`}</td>
                    <td>
                      {c.IsActive && !expired ? (
                        <span className="badge bg-success">Active</span>
                      ) : !c.IsActive ? (
                        <span className="badge bg-secondary">Inactive</span>
                      ) : (
                        <span className="badge bg-danger">Expired</span>
                      )}
                    </td>
                    <td>{c.IsGlobal ? "Global" : c.ProductName || "Product-Specific"}</td>
                    <td>
                      {new Date(c.StartDate).toLocaleDateString()} - {new Date(c.EndDate).toLocaleDateString()}
                    </td>
                    <td>
                      <div className="btn-group">
                        <button type="button" onClick={() => openEdit(c)} className="btn btn-sm btn-outline-primary">
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggle(c.Id)}
                          className={`btn btn-sm ${c.IsActive ? "btn-outline-warning" : "btn-outline-success"}`}
                        >
                          {c.IsActive ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {coupons.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-muted py-4">
                    No coupons created yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <>
          <div className="modal-backdrop fade show" onClick={() => setModalOpen(false)} />
          <div className="modal d-block" tabIndex={-1}>
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content border-0 shadow-lg">
                <form onSubmit={handleSave}>
                  <div className="modal-header">
                    <h5 className="modal-title fw-bold">{editingId ? "Edit Coupon" : "New Coupon"}</h5>
                    <button type="button" className="btn-close" onClick={() => setModalOpen(false)}></button>
                  </div>
                  <div className="modal-body">
                    <div className="mb-3">
                      <label className="form-label fw-semibold">Coupon Code</label>
                      <input
                        type="text"
                        required
                        className="form-control text-uppercase"
                        placeholder="AGHA10"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                      />
                    </div>
                    <div className="row g-2 mb-3">
                      <div className="col-6">
                        <label className="form-label fw-semibold">Discount Type</label>
                        <select
                          className="form-select"
                          value={type}
                          onChange={(e) => setType(Number(e.target.value) as DiscountType)}
                        >
                          <option value={DiscountType.Percentage}>Percentage (%)</option>
                          <option value={DiscountType.FixedAmount}>Fixed Amount (L.E)</option>
                        </select>
                      </div>
                      <div className="col-6">
                        <label className="form-label fw-semibold">Value</label>
                        <input
                          type="number"
                          min={1}
                          step="0.01"
                          required
                          className="form-control"
                          value={value}
                          onChange={(e) => setValue(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="row g-2 mb-3">
                      <div className="col-6">
                        <label className="form-label fw-semibold">Start Date</label>
                        <input
                          type="date"
                          required
                          className="form-control"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                        />
                      </div>
                      <div className="col-6">
                        <label className="form-label fw-semibold">End Date</label>
                        <input
                          type="date"
                          required
                          className="form-control"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="form-check form-switch mb-3">
                      <input
                        type="checkbox"
                        id="globalCoupon"
                        className="form-check-input"
                        checked={isGlobal}
                        onChange={(e) => setIsGlobal(e.target.checked)}
                      />
                      <label htmlFor="globalCoupon" className="form-check-label fw-semibold">
                        Applies to all products (Global)
                      </label>
                    </div>
                    {!isGlobal && (
                      <div>
                        <label className="form-label fw-semibold">Specific Product</label>
                        <select
                          className="form-select"
                          required
                          value={productId}
                          onChange={(e) => setProductId(e.target.value)}
                        >
                          <option value="">Select Product</option>
                          {products.map((p) => (
                            <option key={p.Id} value={p.Id}>
                              {p.Name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                  <div className="modal-footer">
                    <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                      Cancel
                    </button>
                    <button type="submit" disabled={saving} className="btn btn-primary">
                      {saving ? "Saving..." : "Save Coupon"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
