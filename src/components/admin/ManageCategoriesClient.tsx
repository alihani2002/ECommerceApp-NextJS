"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type { Category } from "@/types";

export function ManageCategoriesClient({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Category | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  function openNew() {
    setEditing(null);
    setName("");
    setDescription("");
    setFile(null);
    setModalOpen(true);
  }

  function openEdit(cat: Category) {
    setEditing(cat);
    setName(cat.Name);
    setDescription(cat.Description || "");
    setFile(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      if (editing) fd.set("Id", String(editing.Id));
      fd.set("Name", name);
      fd.set("Description", description);
      if (file) fd.set("imageFile", file);

      await fetch("/api/admin/categories", { method: "POST", body: fd });
      setModalOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(id: number) {
    await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle", id }),
    });
    router.refresh();
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h3 mb-0 fw-bold">Manage Categories</h1>
        <button type="button" onClick={openNew} className="btn btn-primary">
          <i className="bi bi-plus-lg me-1"></i>Create New
        </button>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="table-responsive p-3">
          <table className="table table-bordered table-striped align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Image</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((cat) => (
                <tr key={cat.Id} className={cat.IsDeleted ? "opacity-50" : ""}>
                  <td className="fw-bold">{cat.Name}</td>
                  <td>{cat.Description || "-"}</td>
                  <td>
                    {cat.ImageUrl ? (
                      <img
                        src={cat.ImageUrl}
                        alt={cat.Name}
                        className="rounded"
                        style={{ width: 48, height: 48, objectFit: "cover" }}
                      />
                    ) : (
                      <span className="text-muted small">No Image</span>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${cat.IsDeleted ? "bg-secondary" : "bg-success"}`}>
                      {cat.IsDeleted ? "Inactive" : "Active"}
                    </span>
                  </td>
                  <td>
                    <div className="d-flex gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(cat)}
                        className="btn btn-sm btn-outline-secondary"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggle(cat.Id)}
                        className={`btn btn-sm ${cat.IsDeleted ? "btn-outline-success" : "btn-outline-danger"}`}
                      >
                        {cat.IsDeleted ? "Activate" : "Deactivate"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {categories.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-muted py-4">
                    No categories yet.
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
                    <h5 className="modal-title fw-bold">{editing ? "Edit Category" : "Create Category"}</h5>
                    <button type="button" className="btn-close" onClick={() => setModalOpen(false)}></button>
                  </div>
                  <div className="modal-body">
                    <div className="mb-3">
                      <label className="form-label fw-semibold">Category Name</label>
                      <input
                        type="text"
                        required
                        className="form-control"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </div>
                    <div className="mb-3">
                      <label className="form-label fw-semibold">Description</label>
                      <textarea
                        className="form-control"
                        rows={2}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="form-label fw-semibold">Image (Optional)</label>
                      <input
                        type="file"
                        accept="image/*"
                        className="form-control"
                        onChange={(e) => setFile(e.target.files?.[0] || null)}
                      />
                    </div>
                  </div>
                  <div className="modal-footer">
                    <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                      Cancel
                    </button>
                    <button type="submit" disabled={saving} className="btn btn-primary">
                      {saving ? "Saving..." : "Save"}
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
