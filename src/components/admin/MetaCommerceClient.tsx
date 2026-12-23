"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import type { Product } from "@/types";

export function MetaCommerceClient({
  products,
  pixelEnabled,
  canonicalOrigin,
}: {
  products: Product[];
  pixelEnabled: boolean;
  canonicalOrigin: string;
}) {
  const [origin, setOrigin] = useState(canonicalOrigin);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const catalogUrl = `${origin}/meta/catalog.json`;

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      // ignore
    }
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
        <div>
          <h1 className="h3 mb-1 fw-bold">Meta Commerce</h1>
          <p className="text-muted mb-0">
            Use product links in Meta ads and keep your catalog synced with Meta Commerce Manager.
          </p>
        </div>
        <Link href="/admin/SiteSettings#pixel" className="btn btn-outline-dark">
          <i className="bi bi-activity me-1"></i>Pixel settings
        </Link>
      </div>

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h5 mb-0 fw-bold">Catalog Feed URL</h2>
            <span className={`badge ${pixelEnabled ? "bg-success" : "bg-warning text-dark"}`}>
              {pixelEnabled ? "Pixel connected" : "Pixel needs setup"}
            </span>
          </div>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <code className="bg-light text-dark p-3 rounded flex-grow-1 text-break">{catalogUrl}</code>
            <button type="button" onClick={() => copyText(catalogUrl)} className="btn btn-primary">
              {copied === catalogUrl ? "Copied!" : "Copy feed URL"}
            </button>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <h2 className="h5 mb-0 fw-bold">Product Ad Destinations</h2>
        </div>
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Product</th>
                <th>Catalog ID</th>
                <th>Website URL</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const url = `${origin}/Shop/Details/${p.Id}`;
                return (
                  <tr key={p.Id}>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        {p.Images[0]?.ImageUrl && (
                          <img
                            src={p.Images[0].ImageUrl}
                            alt=""
                            width={42}
                            height={42}
                            className="rounded"
                            style={{ objectFit: "cover" }}
                          />
                        )}
                        <strong>{p.Name}</strong>
                      </div>
                    </td>
                    <td>
                      <code>{p.Id}</code>
                    </td>
                    <td>
                      <a href={url} target="_blank" rel="noopener noreferrer" className="small text-break">
                        {url}
                      </a>
                    </td>
                    <td className="text-end">
                      <button
                        type="button"
                        onClick={() => copyText(url)}
                        className="btn btn-sm btn-outline-secondary"
                      >
                        {copied === url ? "Copied" : "Copy"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
