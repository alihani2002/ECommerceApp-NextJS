"use client";

import React from "react";
import { useRouter } from "next/navigation";
import type { AppUser } from "@/types";

export function ManageUsersClient({ users }: { users: AppUser[] }) {
  const router = useRouter();

  async function toggle(id: string, action: "toggleConfirm" | "toggleDelete") {
    await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    router.refresh();
  }

  return (
    <div>
      <h1 className="h3 mb-4 fw-bold">Manage Users</h1>
      <div className="card border-0 shadow-sm">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th className="ps-4">Username</th>
                <th>Email</th>
                <th>Roles</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.Id}>
                  <td className="ps-4 fw-bold">
                    <span className={u.IsDeleted ? "text-decoration-line-through text-muted" : ""}>
                      {u.UserName}
                    </span>
                  </td>
                  <td>{u.Email}</td>
                  <td>
                    {u.Roles.map((r) => (
                      <span key={r} className="badge bg-dark me-1">
                        {r}
                      </span>
                    ))}
                  </td>
                  <td>
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        onClick={() => toggle(u.Id, "toggleConfirm")}
                        className={`btn btn-sm ${u.EmailConfirmed ? "btn-success" : "btn-outline-secondary"}`}
                      >
                        {u.EmailConfirmed ? "Confirmed" : "Unconfirmed"}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggle(u.Id, "toggleDelete")}
                        className={`btn btn-sm ${u.IsDeleted ? "btn-danger" : "btn-outline-success"}`}
                      >
                        {u.IsDeleted ? "Deleted" : "Active"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
