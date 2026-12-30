import { cache } from "react";
import { query } from "../db";
import { cached, clearDataCache } from "../data-cache";
import type { Category, Product, ProductImage, ProductSize } from "@/types";

export async function getAllCategories(includeDeleted = false): Promise<Category[]> {
  const res = await query(
    includeDeleted
      ? `SELECT * FROM "Categories" ORDER BY "Id" DESC`
      : `SELECT * FROM "Categories" WHERE "IsDeleted" = FALSE ORDER BY "Id" DESC`
  );
  return res.rows.map((r) => ({
    Id: Number(r.Id),
    Name: String(r.Name),
    Description: r.Description,
    ImageUrl: r.ImageUrl,
    IsDeleted: Boolean(r.IsDeleted),
    CreatedOn: r.CreatedOn,
  }));
}

export async function getCategoryById(id: number): Promise<Category | null> {
  const res = await query(`SELECT * FROM "Categories" WHERE "Id" = $1`, [id]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    Id: Number(r.Id),
    Name: String(r.Name),
    Description: r.Description,
    ImageUrl: r.ImageUrl,
    IsDeleted: Boolean(r.IsDeleted),
    CreatedOn: r.CreatedOn,
  };
}

async function createCategoryQuery(data: {
  Name: string;
  Description?: string | null;
  ImageUrl?: string | null;
}): Promise<number> {
  const res = await query<{ Id: number }>(
    `INSERT INTO "Categories" ("Name", "Description", "ImageUrl", "IsDeleted", "CreatedOn")
     VALUES ($1, $2, $3, FALSE, NOW())
     RETURNING "Id"`,
    [data.Name.trim(), data.Description || null, data.ImageUrl || null]
  );
  return Number(res.rows[0].Id);
}

async function updateCategoryQuery(
  id: number,
  data: { Name: string; Description?: string | null; ImageUrl?: string | null }
): Promise<void> {
  await query(
    `UPDATE "Categories"
     SET "Name" = $1,
         "Description" = $2,
         "ImageUrl" = COALESCE($3, "ImageUrl"),
         "LastUpdatedOn" = NOW()
     WHERE "Id" = $4`,
    [data.Name.trim(), data.Description ?? null, data.ImageUrl ?? null, id]
  );
}

async function toggleCategoryStatusQuery(id: number): Promise<void> {
  await query(`UPDATE "Categories" SET "IsDeleted" = NOT "IsDeleted" WHERE "Id" = $1`, [id]);
}

function hydrateProducts(
  productRows: Record<string, any>[],
  imageRows: Record<string, any>[],
  sizeRows: Record<string, any>[]
): Product[] {
  const imagesByProd = new Map<number, ProductImage[]>();
  for (const img of imageRows) {
    const pid = Number(img.ProductId);
    if (!imagesByProd.has(pid)) imagesByProd.set(pid, []);
    imagesByProd.get(pid)!.push({
      Id: Number(img.Id),
      ImageUrl: img.ImageUrl ? String(img.ImageUrl) : null,
      ProductId: pid,
      DisplayOrder: Number(img.DisplayOrder ?? 0),
      WoodColorId: img.WoodColorId != null ? Number(img.WoodColorId) : null,
      IsDeleted: Boolean(img.IsDeleted),
    });
  }

  const sizesByProd = new Map<number, ProductSize[]>();
  for (const s of sizeRows) {
    const pid = Number(s.ProductId);
    if (!sizesByProd.has(pid)) sizesByProd.set(pid, []);
    sizesByProd.get(pid)!.push({
      Id: Number(s.Id),
      SizeName: String(s.SizeName || ""),
      Price: Number(s.Price ?? 0),
      Sku: s.Sku ? String(s.Sku) : null,
      Stock: Number(s.Stock ?? 0),
      MinHeightCm: s.MinHeightCm != null ? Number(s.MinHeightCm) : null,
      MaxHeightCm: s.MaxHeightCm != null ? Number(s.MaxHeightCm) : null,
      MinWeightKg: s.MinWeightKg != null ? Number(s.MinWeightKg) : null,
      MaxWeightKg: s.MaxWeightKg != null ? Number(s.MaxWeightKg) : null,
      TrackInventory: Boolean(s.TrackInventory),
      ContinueSellingWhenOutOfStock: s.ContinueSellingWhenOutOfStock !== false,
      ProductId: pid,
      IsDeleted: Boolean(s.IsDeleted),
    });
  }

  return productRows.map((p) => {
    const id = Number(p.Id);
    const images = (imagesByProd.get(id) || []).sort((a, b) => a.DisplayOrder - b.DisplayOrder);
    const sizes = sizesByProd.get(id) || [];
    return {
      Id: id,
      Name: String(p.Name || ""),
      Description: p.Description != null ? String(p.Description) : null,
      BasePrice: p.BasePrice != null ? Number(p.BasePrice) : null,
      Stock: Number(p.Stock ?? 0),
      TrackInventory: Boolean(p.TrackInventory),
      ContinueSellingWhenOutOfStock: p.ContinueSellingWhenOutOfStock !== false,
      Sku: p.Sku != null ? String(p.Sku) : null,
      IsActive: p.IsActive !== false,
      ShippingPrice: Number(p.ShippingPrice ?? 0),
      HasFreeShipping: Boolean(p.HasFreeShipping),
      CategoryId: p.CategoryId != null ? Number(p.CategoryId) : null,
      DiscountPercentage: p.DiscountPercentage != null ? Number(p.DiscountPercentage) : null,
      DiscountExpiryDate: p.DiscountExpiryDate || null,
      DisplayOrder: Number(p.DisplayOrder ?? 0),
      IsDeleted: Boolean(p.IsDeleted),
      CreatedOn: p.CreatedOn,
      LastUpdatedOn: p.LastUpdatedOn || null,
      CategoryName: p.CategoryName != null ? String(p.CategoryName) : null,
      Images: images,
      Sizes: sizes,
    };
  });
}

export async function getAllProducts(onlyActive = false): Promise<Product[]> {
  const whereClause = onlyActive
    ? `p."IsDeleted" = FALSE AND p."IsActive" = TRUE`
    : `p."IsDeleted" = FALSE`;

  const [prodRes, imgRes, sizeRes] = await Promise.all([
    query(`
      SELECT p.*, c."Name" AS "CategoryName"
      FROM "Products" p
      LEFT JOIN "Categories" c ON c."Id" = p."CategoryId" AND c."IsDeleted" = FALSE
      WHERE ${whereClause}
      ORDER BY p."DisplayOrder" ASC, p."Id" DESC
    `),
    query(`
      SELECT pi.*
      FROM "ProductImages" pi
      INNER JOIN "Products" p ON p."Id" = pi."ProductId"
      WHERE p."IsDeleted" = FALSE AND pi."IsDeleted" = FALSE
      ORDER BY pi."DisplayOrder" ASC, pi."Id" ASC
    `),
    query(`
      SELECT ps.*
      FROM "ProductSizes" ps
      INNER JOIN "Products" p ON p."Id" = ps."ProductId"
      WHERE p."IsDeleted" = FALSE AND ps."IsDeleted" = FALSE
      ORDER BY ps."Id" ASC
    `),
  ]);

  return hydrateProducts(prodRes.rows, imgRes.rows, sizeRes.rows);
}

export async function getProductById(id: number): Promise<Product | null> {
  const [prodRes, imgRes, sizeRes] = await Promise.all([
    query(
      `SELECT p.*, c."Name" AS "CategoryName"
       FROM "Products" p
       LEFT JOIN "Categories" c ON c."Id" = p."CategoryId"
       WHERE p."Id" = $1 AND p."IsDeleted" = FALSE`,
      [id]
    ),
    query(
      `SELECT * FROM "ProductImages" WHERE "ProductId" = $1 AND "IsDeleted" = FALSE ORDER BY "DisplayOrder" ASC, "Id" ASC`,
      [id]
    ),
    query(
      `SELECT * FROM "ProductSizes" WHERE "ProductId" = $1 AND "IsDeleted" = FALSE ORDER BY "Id" ASC`,
      [id]
    ),
  ]);

  if (prodRes.rows.length === 0) return null;
  return hydrateProducts(prodRes.rows, imgRes.rows, sizeRes.rows)[0] || null;
}

export async function getProductsByIds(ids: number[]): Promise<Product[]> {
  if (ids.length === 0) return [];
  const [prodRes, imgRes, sizeRes] = await Promise.all([
    query(
      `SELECT p.*, c."Name" AS "CategoryName"
       FROM "Products" p
       LEFT JOIN "Categories" c ON c."Id" = p."CategoryId"
       WHERE p."Id" = ANY($1::int[]) AND p."IsDeleted" = FALSE`,
      [ids]
    ),
    query(
      `SELECT * FROM "ProductImages" WHERE "ProductId" = ANY($1::int[]) AND "IsDeleted" = FALSE ORDER BY "DisplayOrder" ASC, "Id" ASC`,
      [ids]
    ),
    query(
      `SELECT * FROM "ProductSizes" WHERE "ProductId" = ANY($1::int[]) AND "IsDeleted" = FALSE ORDER BY "Id" ASC`,
      [ids]
    ),
  ]);
  return hydrateProducts(prodRes.rows, imgRes.rows, sizeRes.rows);
}

export async function getActiveOfferBanner(): Promise<{
  DiscountPercentage: number;
  DiscountExpiryDate: Date | null;
} | null> {
  const res = await query(`
    SELECT "DiscountPercentage", "DiscountExpiryDate"
    FROM "Products"
    WHERE "IsDeleted" = FALSE
      AND "IsActive" = TRUE
      AND "DiscountPercentage" > 0
      AND ("DiscountExpiryDate" IS NULL OR "DiscountExpiryDate" > NOW())
    ORDER BY "DiscountPercentage" DESC,
      CASE WHEN "DiscountExpiryDate" IS NULL THEN 1 ELSE 0 END ASC,
      "DiscountExpiryDate" ASC
    LIMIT 1
  `);
  if (res.rows.length === 0) return null;
  return {
    DiscountPercentage: Number(res.rows[0].DiscountPercentage),
    DiscountExpiryDate: res.rows[0].DiscountExpiryDate || null,
  };
}

export interface ProductSizeInput {
  Id?: number;
  SizeName: string;
  Price?: number;
  Stock?: number;
  Sku?: string | null;
  MinHeightCm?: number | null;
  MaxHeightCm?: number | null;
  MinWeightKg?: number | null;
  MaxWeightKg?: number | null;
}

async function createProductQuery(data: {
  Name: string;
  Description?: string | null;
  BasePrice?: number | null;
  Stock?: number;
  TrackInventory?: boolean;
  Sku?: string | null;
  IsActive?: boolean;
  HasFreeShipping?: boolean;
  CategoryId?: number | null;
  DiscountPercentage?: number | null;
  DiscountExpiryDate?: Date | null;
  DisplayOrder?: number;
  ImageUrls?: string[];
  Sizes?: ProductSizeInput[];
}): Promise<number> {
  const res = await query<{ Id: number }>(
    `INSERT INTO "Products" (
      "Name", "Description", "BasePrice", "Stock", "TrackInventory", "ContinueSellingWhenOutOfStock",
      "Sku", "IsActive", "ShippingPrice", "HasFreeShipping", "CategoryId",
      "DiscountPercentage", "DiscountExpiryDate", "DisplayOrder", "IsDeleted", "CreatedOn"
    ) VALUES ($1, $2, $3, $4, $5, TRUE, $6, $7, 0, $8, $9, $10, $11, $12, FALSE, NOW())
    RETURNING "Id"`,
    [
      data.Name.trim() || "Untitled product",
      data.Description || null,
      data.BasePrice ?? 0,
      data.Stock ?? 0,
      Boolean(data.TrackInventory),
      data.Sku || null,
      data.IsActive !== false,
      Boolean(data.HasFreeShipping),
      data.CategoryId || null,
      data.DiscountPercentage ?? null,
      data.DiscountExpiryDate || null,
      data.DisplayOrder ?? 0,
    ]
  );

  const productId = Number(res.rows[0].Id);

  if (data.ImageUrls && data.ImageUrls.length > 0) {
    for (let i = 0; i < data.ImageUrls.length; i++) {
      await query(
        `INSERT INTO "ProductImages" ("ImageUrl", "ProductId", "DisplayOrder", "IsDeleted", "CreatedOn")
         VALUES ($1, $2, $3, FALSE, NOW())`,
        [data.ImageUrls[i], productId, i]
      );
    }
  }

  if (data.Sizes && data.Sizes.length > 0) {
    for (const s of data.Sizes) {
      if (!s.SizeName?.trim()) continue;
      await query(
        `INSERT INTO "ProductSizes" (
          "SizeName", "Price", "Sku", "Stock", "MinHeightCm", "MaxHeightCm", "MinWeightKg", "MaxWeightKg",
          "TrackInventory", "ContinueSellingWhenOutOfStock", "ProductId", "IsDeleted", "CreatedOn"
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE, $10, FALSE, NOW())`,
        [
          s.SizeName.trim(),
          s.Price ?? data.BasePrice ?? 0,
          s.Sku || null,
          s.Stock ?? 0,
          s.MinHeightCm ?? null,
          s.MaxHeightCm ?? null,
          s.MinWeightKg ?? null,
          s.MaxWeightKg ?? null,
          Boolean(data.TrackInventory),
          productId,
        ]
      );
    }
  }

  return productId;
}

async function updateProductQuery(
  id: number,
  data: {
    Name: string;
    Description?: string | null;
    BasePrice?: number | null;
    Stock?: number;
    TrackInventory?: boolean;
    Sku?: string | null;
    IsActive?: boolean;
    HasFreeShipping?: boolean;
    CategoryId?: number | null;
    DiscountPercentage?: number | null;
    DiscountExpiryDate?: Date | null;
    DisplayOrder?: number;
    NewImageUrls?: string[];
    DeletedImageIds?: number[];
    ImageOrders?: Record<number, number>;
    Sizes?: ProductSizeInput[];
  }
): Promise<void> {
  await query(
    `UPDATE "Products"
     SET "Name" = $1,
         "Description" = $2,
         "BasePrice" = $3,
         "Stock" = $4,
         "TrackInventory" = $5,
         "Sku" = $6,
         "IsActive" = $7,
         "HasFreeShipping" = $8,
         "CategoryId" = $9,
         "DiscountPercentage" = $10,
         "DiscountExpiryDate" = $11,
         "DisplayOrder" = $12,
         "LastUpdatedOn" = NOW()
     WHERE "Id" = $13`,
    [
      data.Name.trim() || "Untitled product",
      data.Description || null,
      data.BasePrice ?? 0,
      data.Stock ?? 0,
      Boolean(data.TrackInventory),
      data.Sku || null,
      data.IsActive !== false,
      Boolean(data.HasFreeShipping),
      data.CategoryId || null,
      data.DiscountPercentage ?? null,
      data.DiscountExpiryDate || null,
      data.DisplayOrder ?? 0,
      id,
    ]
  );

  if (data.DeletedImageIds && data.DeletedImageIds.length > 0) {
    for (const imgId of data.DeletedImageIds) {
      await query(
        `UPDATE "ProductImages" SET "IsDeleted" = TRUE WHERE "Id" = $1 AND "ProductId" = $2`,
        [imgId, id]
      );
    }
  }

  if (data.ImageOrders) {
    for (const [imgIdStr, ord] of Object.entries(data.ImageOrders)) {
      await query(
        `UPDATE "ProductImages" SET "DisplayOrder" = $1 WHERE "Id" = $2 AND "ProductId" = $3`,
        [ord, Number(imgIdStr), id]
      );
    }
  }

  if (data.NewImageUrls && data.NewImageUrls.length > 0) {
    const maxOrderRes = await query<{ maxOrd: number }>(
      `SELECT COALESCE(MAX("DisplayOrder"), -1)::int AS "maxOrd" FROM "ProductImages" WHERE "ProductId" = $1 AND "IsDeleted" = FALSE`,
      [id]
    );
    let nextOrd = Number(maxOrderRes.rows[0]?.maxOrd ?? -1) + 1;
    for (const url of data.NewImageUrls) {
      await query(
        `INSERT INTO "ProductImages" ("ImageUrl", "ProductId", "DisplayOrder", "IsDeleted", "CreatedOn")
         VALUES ($1, $2, $3, FALSE, NOW())`,
        [url, id, nextOrd++]
      );
    }
  }

  if (data.Sizes) {
    const keepIds: number[] = [];
    for (const s of data.Sizes) {
      if (!s.SizeName?.trim()) continue;
      if (s.Id && s.Id > 0) {
        keepIds.push(Number(s.Id));
        await query(
          `UPDATE "ProductSizes"
           SET "SizeName" = $1,
               "Price" = $2,
               "Sku" = $3,
               "Stock" = $4,
               "MinHeightCm" = $5,
               "MaxHeightCm" = $6,
               "MinWeightKg" = $7,
               "MaxWeightKg" = $8,
               "TrackInventory" = $9,
               "IsDeleted" = FALSE,
               "LastUpdatedOn" = NOW()
           WHERE "Id" = $10 AND "ProductId" = $11`,
          [
            s.SizeName.trim(),
            s.Price ?? data.BasePrice ?? 0,
            s.Sku || null,
            s.Stock ?? 0,
            s.MinHeightCm ?? null,
            s.MaxHeightCm ?? null,
            s.MinWeightKg ?? null,
            s.MaxWeightKg ?? null,
            Boolean(data.TrackInventory),
            Number(s.Id),
            id,
          ]
        );
      } else {
        const ins = await query<{ Id: number }>(
          `INSERT INTO "ProductSizes" (
            "SizeName", "Price", "Sku", "Stock", "MinHeightCm", "MaxHeightCm", "MinWeightKg", "MaxWeightKg",
            "TrackInventory", "ContinueSellingWhenOutOfStock", "ProductId", "IsDeleted", "CreatedOn"
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE, $10, FALSE, NOW())
          RETURNING "Id"`,
          [
            s.SizeName.trim(),
            s.Price ?? data.BasePrice ?? 0,
            s.Sku || null,
            s.Stock ?? 0,
            s.MinHeightCm ?? null,
            s.MaxHeightCm ?? null,
            s.MinWeightKg ?? null,
            s.MaxWeightKg ?? null,
            Boolean(data.TrackInventory),
            id,
          ]
        );
        keepIds.push(Number(ins.rows[0].Id));
      }
    }

    if (keepIds.length > 0) {
      await query(
        `UPDATE "ProductSizes" SET "IsDeleted" = TRUE WHERE "ProductId" = $1 AND NOT ("Id" = ANY($2::int[]))`,
        [id, keepIds]
      );
    } else {
      await query(`UPDATE "ProductSizes" SET "IsDeleted" = TRUE WHERE "ProductId" = $1`, [id]);
    }
  }
}

async function deleteProductQuery(id: number): Promise<void> {
  await query(`UPDATE "Products" SET "IsDeleted" = TRUE, "LastUpdatedOn" = NOW() WHERE "Id" = $1`, [id]);
}

/** Cached reads for the public storefront. Admin pages use the uncached versions. */
export const getStorefrontProducts = cache(() => cached("products", () => getAllProducts(true)));
export const getStorefrontCategories = cache(() => cached("categories", () => getAllCategories(false)));
export const getStorefrontOffer = cache(() => cached("offer", getActiveOfferBanner));

/** Runs a write and drops cached data afterwards, even if it failed half way. */
function invalidating<A extends unknown[], R>(write: (...args: A) => Promise<R>) {
  return async (...args: A): Promise<R> => {
    try {
      return await write(...args);
    } finally {
      clearDataCache();
    }
  };
}

export const createCategory = invalidating(createCategoryQuery);
export const updateCategory = invalidating(updateCategoryQuery);
export const toggleCategoryStatus = invalidating(toggleCategoryStatusQuery);
export const createProduct = invalidating(createProductQuery);
export const updateProduct = invalidating(updateProductQuery);
export const deleteProduct = invalidating(deleteProductQuery);
