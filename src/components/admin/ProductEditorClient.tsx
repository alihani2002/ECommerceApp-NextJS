"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Category, Product } from "@/types";

interface SizeRow {
  Id?: number;
  SizeName: string;
  Stock: number;
  Sku: string;
  MinHeightCm: string;
  MaxHeightCm: string;
  MinWeightKg: string;
  MaxWeightKg: string;
}

export function ProductEditorClient({
  product,
  categories,
}: {
  product?: Product;
  categories: Category[];
}) {
  const router = useRouter();
  const isEdit = Boolean(product);

  const [name, setName] = useState(product?.Name || "");
  const [description, setDescription] = useState(product?.Description || "");
  const [categoryId, setCategoryId] = useState(product?.CategoryId ? String(product.CategoryId) : "");
  const [sku, setSku] = useState(product?.Sku || "");
  const [displayOrder, setDisplayOrder] = useState(String(product?.DisplayOrder ?? 0));
  const [basePrice, setBasePrice] = useState(product?.BasePrice != null ? String(product.BasePrice) : "");
  const [discountPct, setDiscountPct] = useState(
    product?.DiscountPercentage != null ? String(product.DiscountPercentage) : ""
  );
  const [discountExpiry, setDiscountExpiry] = useState(
    product?.DiscountExpiryDate ? new Date(product.DiscountExpiryDate).toISOString().slice(0, 16) : ""
  );
  const [hasFreeShipping, setHasFreeShipping] = useState(Boolean(product?.HasFreeShipping));
  const [isActive, setIsActive] = useState(product ? product.IsActive : true);
  const [isUnlimited, setIsUnlimited] = useState(product ? !product.TrackInventory : true);
  const [stock, setStock] = useState(String(product?.Stock ?? 0));

  const [deletedImageIds, setDeletedImageIds] = useState<number[]>([]);
  const [files, setFiles] = useState<FileList | null>(null);

  const [sizes, setSizes] = useState<SizeRow[]>(
    product?.Sizes.map((s) => ({
      Id: s.Id,
      SizeName: s.SizeName,
      Stock: s.Stock,
      Sku: s.Sku || "",
      MinHeightCm: s.MinHeightCm != null ? String(s.MinHeightCm) : "",
      MaxHeightCm: s.MaxHeightCm != null ? String(s.MaxHeightCm) : "",
      MinWeightKg: s.MinWeightKg != null ? String(s.MinWeightKg) : "",
      MaxWeightKg: s.MaxWeightKg != null ? String(s.MaxWeightKg) : "",
    })) || []
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addSizes(names: string[]) {
    setSizes((prev) => {
      const next = [...prev];
      for (const n of names) {
        const trimmed = n.trim();
        if (!trimmed) {
          next.push({
            SizeName: "",
            Stock: 10,
            Sku: "",
            MinHeightCm: "",
            MaxHeightCm: "",
            MinWeightKg: "",
            MaxWeightKg: "",
          });
          continue;
        }
        if (!next.some((x) => x.SizeName.toUpperCase() === trimmed.toUpperCase())) {
          next.push({
            SizeName: trimmed,
            Stock: 10,
            Sku: "",
            MinHeightCm: "",
            MaxHeightCm: "",
            MinWeightKg: "",
            MaxWeightKg: "",
          });
        }
      }
      return next;
    });
  }

  function updateSizeField(index: number, field: keyof SizeRow, value: string | number) {
    setSizes((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const fd = new FormData();
      if (product?.Id) fd.set("Id", String(product.Id));
      fd.set("Name", name);
      fd.set("Description", description);
      if (categoryId) fd.set("CategoryId", categoryId);
      fd.set("Sku", sku);
      fd.set("DisplayOrder", displayOrder || "0");
      fd.set("BasePrice", basePrice || "0");
      if (discountPct) fd.set("DiscountPercentage", discountPct);
      if (discountExpiry) fd.set("DiscountExpiryDate", discountExpiry);
      fd.set("HasFreeShipping", String(hasFreeShipping));
      fd.set("IsActive", String(isActive));
      fd.set("IsUnlimitedStock", String(isUnlimited));
      fd.set("Stock", stock || "0");

      if (files) {
        for (let i = 0; i < files.length; i++) {
          fd.append("uploadedImages", files[i]);
        }
      }

      fd.set("DeletedImageIdsJson", JSON.stringify(deletedImageIds));
      fd.set(
        "SizesJson",
        JSON.stringify(
          sizes
            .filter((s) => s.SizeName.trim())
            .map((s) => ({
              Id: s.Id,
              SizeName: s.SizeName.trim(),
              Price: Number(basePrice || 0),
              Stock: Number(s.Stock || 0),
              Sku: s.Sku.trim() || null,
              MinHeightCm: s.MinHeightCm ? Number(s.MinHeightCm) : null,
              MaxHeightCm: s.MaxHeightCm ? Number(s.MaxHeightCm) : null,
              MinWeightKg: s.MinWeightKg ? Number(s.MinWeightKg) : null,
              MaxWeightKg: s.MaxWeightKg ? Number(s.MaxWeightKg) : null,
            }))
        )
      );

      const res = await fetch("/api/admin/products", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (data.success) {
        router.push("/admin/ManageProducts");
        router.refresh();
      } else {
        setError(data.message || "Failed to save product.");
        setSaving(false);
      }
    } catch {
      setError("Network error while saving product.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h1 className="h3 mb-1 fw-bold">
            <i className="bi bi-box-seam me-2 text-primary"></i>
            {isEdit ? `Edit Product: ${product?.Name}` : "Add Product"}
          </h1>
          <p className="text-muted mb-0">Configure clothing sizes, fit guide ranges, images, and pricing.</p>
        </div>
        <div className="d-flex gap-2">
          <Link href="/admin/ManageProducts" className="btn btn-outline-secondary">
            Cancel
          </Link>
          <button type="submit" disabled={saving} className="btn btn-primary px-4">
            <i className="bi bi-check-lg me-1"></i>
            {saving ? "Saving..." : "Save Product"}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-4">
        <div className="col-lg-8">
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body">
              <h2 className="h5 fw-bold mb-3">Product Information</h2>
              <div className="mb-3">
                <label className="form-label fw-semibold">Product Title</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Premium Cotton Oversized T-Shirt"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label fw-semibold">Description</label>
                <textarea
                  className="form-control"
                  rows={5}
                  placeholder="Fabric material, fit, care instructions... Use **Bold** or - bullets"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body">
              <h2 className="h5 fw-bold mb-2">Product Images</h2>
              <p className="text-muted small mb-3">
                Upload high quality photos. Works seamlessly on Vercel &amp; Cloudflare serverless deployments.
              </p>
              <input
                type="file"
                className="form-control mb-3"
                multiple
                accept="image/*"
                onChange={(e) => setFiles(e.target.files)}
              />

              {product && product.Images.length > 0 && (
                <div className="row g-2 mt-2">
                  {product.Images.map((img) => {
                    const marked = deletedImageIds.includes(img.Id);
                    return (
                      <div key={img.Id} className="col-4 col-md-3">
                        <div className={`border rounded p-1 text-center ${marked ? "opacity-50 bg-danger-subtle" : ""}`}>
                          <img
                            src={img.ImageUrl || ""}
                            alt=""
                            className="w-100 rounded mb-1"
                            style={{ height: 100, objectFit: "cover" }}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setDeletedImageIds((prev) =>
                                prev.includes(img.Id) ? prev.filter((x) => x !== img.Id) : [...prev, img.Id]
                              )
                            }
                            className={`btn btn-sm w-100 ${marked ? "btn-secondary" : "btn-outline-danger"}`}
                          >
                            {marked ? "Undo Delete" : "Delete"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Clothing Sizes */}
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
              <div>
                <h2 className="h5 fw-bold mb-0">Clothing Sizes / مقاسات الملابس</h2>
                <small className="text-muted">Quick presets + optional height/weight fit recommendations.</small>
              </div>
              {sizes.length > 0 && (
                <button type="button" onClick={() => setSizes([])} className="btn btn-sm btn-outline-danger">
                  Clear All
                </button>
              )}
            </div>
            <div className="card-body">
              <div className="p-3 mb-3 rounded bg-light border">
                <div className="d-flex flex-wrap gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => addSizes(["S", "M", "L", "XL", "XXL"])}
                    className="btn btn-sm btn-outline-dark"
                  >
                    Standard (S - XXL)
                  </button>
                  <button
                    type="button"
                    onClick={() => addSizes(["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"])}
                    className="btn btn-sm btn-outline-dark"
                  >
                    Extended (XS - 4XL)
                  </button>
                  <button
                    type="button"
                    onClick={() => addSizes(["30", "32", "34", "36", "38", "40"])}
                    className="btn btn-sm btn-outline-dark"
                  >
                    Pants (30 - 40)
                  </button>
                  <button type="button" onClick={() => addSizes(["Free Size"])} className="btn btn-sm btn-outline-dark">
                    Free Size
                  </button>
                </div>
                <div className="d-flex flex-wrap gap-1">
                  {["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"].map((pill) => (
                    <button
                      key={pill}
                      type="button"
                      onClick={() => addSizes([pill])}
                      className="btn btn-sm btn-white border bg-white"
                    >
                      + {pill}
                    </button>
                  ))}
                </div>
              </div>

              {sizes.length > 0 ? (
                <div className="table-responsive">
                  <table className="table align-middle">
                    <thead className="table-light">
                      <tr>
                        <th>Size</th>
                        <th>Stock</th>
                        <th>SKU</th>
                        <th>Height (cm)</th>
                        <th>Weight (kg)</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {sizes.map((row, idx) => (
                        <tr key={idx}>
                          <td style={{ minWidth: 100 }}>
                            <input
                              type="text"
                              className="form-control form-control-sm fw-bold"
                              required
                              value={row.SizeName}
                              onChange={(e) => updateSizeField(idx, "SizeName", e.target.value)}
                            />
                          </td>
                          <td style={{ minWidth: 85 }}>
                            <input
                              type="number"
                              min={0}
                              className="form-control form-control-sm"
                              value={row.Stock}
                              onChange={(e) => updateSizeField(idx, "Stock", Number(e.target.value))}
                            />
                          </td>
                          <td style={{ minWidth: 100 }}>
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Optional"
                              value={row.Sku}
                              onChange={(e) => updateSizeField(idx, "Sku", e.target.value)}
                            />
                          </td>
                          <td style={{ minWidth: 145 }}>
                            <div className="input-group input-group-sm">
                              <input
                                type="number"
                                className="form-control"
                                placeholder="Min"
                                value={row.MinHeightCm}
                                onChange={(e) => updateSizeField(idx, "MinHeightCm", e.target.value)}
                              />
                              <input
                                type="number"
                                className="form-control"
                                placeholder="Max"
                                value={row.MaxHeightCm}
                                onChange={(e) => updateSizeField(idx, "MaxHeightCm", e.target.value)}
                              />
                            </div>
                          </td>
                          <td style={{ minWidth: 145 }}>
                            <div className="input-group input-group-sm">
                              <input
                                type="number"
                                className="form-control"
                                placeholder="Min"
                                value={row.MinWeightKg}
                                onChange={(e) => updateSizeField(idx, "MinWeightKg", e.target.value)}
                              />
                              <input
                                type="number"
                                className="form-control"
                                placeholder="Max"
                                value={row.MaxWeightKg}
                                onChange={(e) => updateSizeField(idx, "MaxWeightKg", e.target.value)}
                              />
                            </div>
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => setSizes((prev) => prev.filter((_, i) => i !== idx))}
                              className="btn btn-sm btn-outline-danger"
                            >
                              X
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted text-center py-3 mb-0">No sizes added yet.</p>
              )}

              <button type="button" onClick={() => addSizes([""])} className="btn btn-sm btn-outline-primary mt-2">
                + Add Custom Size
              </button>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="col-lg-4">
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body">
              <h2 className="h5 fw-bold mb-3">Organization</h2>
              <div className="mb-3">
                <label className="form-label fw-semibold">Category</label>
                <select
                  className="form-select"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  <option value="">No category</option>
                  {categories.map((c) => (
                    <option key={c.Id} value={c.Id}>
                      {c.Name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">Master SKU</label>
                <input
                  type="text"
                  className="form-control"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label fw-semibold">Sort Order</label>
                <input
                  type="number"
                  className="form-control"
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body">
              <h2 className="h5 fw-bold mb-3">Pricing &amp; Sale</h2>
              <div className="mb-3">
                <label className="form-label fw-semibold">Base Price (EGP)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className="form-control"
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                />
              </div>
              <div className="mb-3">
                <label className="form-label fw-semibold">Sale Discount %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  className="form-control"
                  value={discountPct}
                  onChange={(e) => setDiscountPct(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label fw-semibold">Sale Ends (Optional)</label>
                <input
                  type="datetime-local"
                  className="form-control"
                  value={discountExpiry}
                  onChange={(e) => setDiscountExpiry(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body">
              <h2 className="h5 fw-bold mb-3">Shipping</h2>
              <div className="form-check form-switch">
                <input
                  type="checkbox"
                  id="freeShipSwitch"
                  className="form-check-input"
                  checked={hasFreeShipping}
                  onChange={(e) => setHasFreeShipping(e.target.checked)}
                />
                <label htmlFor="freeShipSwitch" className="form-check-label fw-semibold">
                  Free Shipping / شحن مجاني
                </label>
              </div>
            </div>
          </div>

          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <h2 className="h5 fw-bold mb-3">Inventory Status</h2>
              <div className="form-check form-switch mb-3">
                <input
                  type="checkbox"
                  id="activeSwitch"
                  className="form-check-input"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <label htmlFor="activeSwitch" className="form-check-label fw-semibold">
                  Available in Store
                </label>
              </div>
              <div className="form-check form-switch mb-3">
                <input
                  type="checkbox"
                  id="unlimitedSwitch"
                  className="form-check-input"
                  checked={isUnlimited}
                  onChange={(e) => setIsUnlimited(e.target.checked)}
                />
                <label htmlFor="unlimitedSwitch" className="form-check-label fw-semibold">
                  Unlimited Stock
                </label>
              </div>
              {!isUnlimited && (
                <div>
                  <label className="form-label fw-semibold">Total Stock Quantity</label>
                  <input
                    type="number"
                    min={0}
                    className="form-control"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
