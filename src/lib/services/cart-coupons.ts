import { query } from "../db";
import type { CartItem, Coupon } from "@/types";
import { DiscountType } from "@/types";
import { getProductsByIds } from "./catalog";

export async function getCartItems(cartIdentifier: string): Promise<CartItem[]> {
  if (!cartIdentifier) return [];
  const res = await query(
    `SELECT ci.*, ps."SizeName" AS "SizeName", ps."Price" AS "SizePrice", ps."Stock" AS "SizeStock"
     FROM "CartItems" ci
     INNER JOIN "Products" p ON p."Id" = ci."ProductId" AND p."IsDeleted" = FALSE
     LEFT JOIN "ProductSizes" ps ON ps."Id" = ci."ProductSizeId"
     WHERE ci."UserId" = $1
     ORDER BY ci."DateCreated" DESC`,
    [cartIdentifier]
  );

  const products = await getProductsByIds([...new Set(res.rows.map((r) => Number(r.ProductId)))]);
  const productsById = new Map(products.map((p) => [p.Id, p]));

  const items: CartItem[] = [];
  for (const row of res.rows) {
    const product = productsById.get(Number(row.ProductId));
    if (!product) continue;
    const size = row.ProductSizeId
      ? product.Sizes.find((s) => s.Id === Number(row.ProductSizeId)) ||
        (row.SizeName
          ? {
              Id: Number(row.ProductSizeId),
              SizeName: String(row.SizeName),
              Price: Number(row.SizePrice ?? product.BasePrice ?? 0),
              Sku: null,
              Stock: Number(row.SizeStock ?? 0),
              MinHeightCm: null,
              MaxHeightCm: null,
              MinWeightKg: null,
              MaxWeightKg: null,
              TrackInventory: product.TrackInventory,
              ContinueSellingWhenOutOfStock: true,
              ProductId: product.Id,
              IsDeleted: false,
            }
          : null)
      : null;

    items.push({
      Id: Number(row.Id),
      UserId: String(row.UserId),
      ProductId: product.Id,
      Quantity: Number(row.Quantity),
      ProductSizeId: row.ProductSizeId != null ? Number(row.ProductSizeId) : null,
      WoodColorId: row.WoodColorId != null ? Number(row.WoodColorId) : null,
      DateCreated: row.DateCreated,
      Product: product,
      ProductSize: size,
    });
  }
  return items;
}

export async function addToCart(
  cartIdentifier: string,
  productId: number,
  quantity = 1,
  productSizeId?: number | null,
  woodColorId?: number | null
): Promise<void> {
  const existing = await query<{ Id: number; Quantity: number }>(
    `SELECT "Id", "Quantity"
     FROM "CartItems"
     WHERE "UserId" = $1
       AND "ProductId" = $2
       AND (($3::int IS NULL AND "ProductSizeId" IS NULL) OR "ProductSizeId" = $3::int)
     LIMIT 1`,
    [cartIdentifier, productId, productSizeId || null]
  );

  if (existing.rows.length > 0) {
    const newQty = Number(existing.rows[0].Quantity) + Math.max(1, quantity);
    await query(`UPDATE "CartItems" SET "Quantity" = $1 WHERE "Id" = $2`, [newQty, existing.rows[0].Id]);
  } else {
    await query(
      `INSERT INTO "CartItems" ("UserId", "ProductId", "Quantity", "ProductSizeId", "WoodColorId", "DateCreated")
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [cartIdentifier, productId, Math.max(1, quantity), productSizeId || null, woodColorId || null]
    );
  }
}

export async function updateCartItemQuantity(
  cartIdentifier: string,
  itemId: number,
  deltaOrNewQty: number,
  isDelta = true
): Promise<void> {
  const existing = await query<{ Id: number; Quantity: number }>(
    `SELECT "Id", "Quantity" FROM "CartItems" WHERE "Id" = $1 AND "UserId" = $2 LIMIT 1`,
    [itemId, cartIdentifier]
  );

  if (existing.rows.length === 0) return;
  const nextQty = isDelta ? Number(existing.rows[0].Quantity) + deltaOrNewQty : deltaOrNewQty;
  if (nextQty <= 0) {
    await removeFromCart(itemId, cartIdentifier);
  } else {
    await query(`UPDATE "CartItems" SET "Quantity" = $1 WHERE "Id" = $2`, [nextQty, itemId]);
  }
}

export async function removeFromCart(itemId: number, cartIdentifier?: string): Promise<void> {
  if (cartIdentifier) {
    await query(`DELETE FROM "CartItems" WHERE "Id" = $1 AND "UserId" = $2`, [itemId, cartIdentifier]);
  } else {
    await query(`DELETE FROM "CartItems" WHERE "Id" = $1`, [itemId]);
  }
}

export async function clearCart(cartIdentifier: string): Promise<void> {
  await query(`DELETE FROM "CartItems" WHERE "UserId" = $1`, [cartIdentifier]);
}

// --- Coupons ---

export async function deactivateExpiredCoupons(): Promise<void> {
  await query(`UPDATE "Coupons" SET "IsActive" = FALSE WHERE "IsActive" = TRUE AND "EndDate" < NOW()`);
}

export async function getAllCoupons(): Promise<Coupon[]> {
  await deactivateExpiredCoupons();
  const res = await query(`
    SELECT c.*, p."Name" AS "ProductName"
    FROM "Coupons" c
    LEFT JOIN "Products" p ON p."Id" = c."ProductId"
    WHERE c."IsDeleted" = FALSE
    ORDER BY c."Id" DESC
  `);
  return res.rows.map((r) => ({
    Id: Number(r.Id),
    Code: String(r.Code),
    Type: Number(r.Type) as DiscountType,
    Value: Number(r.Value),
    StartDate: r.StartDate,
    EndDate: r.EndDate,
    IsGlobal: Boolean(r.IsGlobal),
    ProductId: r.ProductId != null ? Number(r.ProductId) : null,
    ProductName: r.ProductName ? String(r.ProductName) : null,
    IsActive: Boolean(r.IsActive),
    IsDeleted: Boolean(r.IsDeleted),
  }));
}

export async function getCouponById(id: number): Promise<Coupon | null> {
  const res = await query(`SELECT * FROM "Coupons" WHERE "Id" = $1 AND "IsDeleted" = FALSE`, [id]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    Id: Number(r.Id),
    Code: String(r.Code),
    Type: Number(r.Type) as DiscountType,
    Value: Number(r.Value),
    StartDate: r.StartDate,
    EndDate: r.EndDate,
    IsGlobal: Boolean(r.IsGlobal),
    ProductId: r.ProductId != null ? Number(r.ProductId) : null,
    IsActive: Boolean(r.IsActive),
    IsDeleted: Boolean(r.IsDeleted),
  };
}

export async function validateAndGetCoupon(code: string): Promise<Coupon | null> {
  if (!code?.trim()) return null;
  const res = await query(
    `SELECT *
     FROM "Coupons"
     WHERE UPPER("Code") = UPPER($1)
       AND "IsDeleted" = FALSE
       AND "IsActive" = TRUE
       AND "StartDate" <= NOW()
       AND "EndDate" > NOW()
     LIMIT 1`,
    [code.trim()]
  );
  const r = res.rows[0];
  if (!r) return null;
  return {
    Id: Number(r.Id),
    Code: String(r.Code),
    Type: Number(r.Type) as DiscountType,
    Value: Number(r.Value),
    StartDate: r.StartDate,
    EndDate: r.EndDate,
    IsGlobal: Boolean(r.IsGlobal),
    ProductId: r.ProductId != null ? Number(r.ProductId) : null,
    IsActive: Boolean(r.IsActive),
    IsDeleted: Boolean(r.IsDeleted),
  };
}

export async function createCoupon(data: {
  Code: string;
  Type: DiscountType;
  Value: number;
  StartDate: Date;
  EndDate: Date;
  IsGlobal: boolean;
  ProductId?: number | null;
  IsActive?: boolean;
}): Promise<number> {
  const res = await query<{ Id: number }>(
    `INSERT INTO "Coupons" ("Code", "Type", "Value", "StartDate", "EndDate", "IsGlobal", "ProductId", "IsActive", "IsDeleted", "CreatedOn")
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE, NOW())
     RETURNING "Id"`,
    [
      data.Code.trim().toUpperCase(),
      data.Type,
      data.Value,
      data.StartDate,
      data.EndDate,
      data.IsGlobal,
      data.IsGlobal ? null : data.ProductId || null,
      data.IsActive !== false,
    ]
  );
  return Number(res.rows[0].Id);
}

export async function updateCoupon(
  id: number,
  data: {
    Code: string;
    Type: DiscountType;
    Value: number;
    StartDate: Date;
    EndDate: Date;
    IsGlobal: boolean;
    ProductId?: number | null;
    IsActive?: boolean;
  }
): Promise<void> {
  await query(
    `UPDATE "Coupons"
     SET "Code" = $1,
         "Type" = $2,
         "Value" = $3,
         "StartDate" = $4,
         "EndDate" = $5,
         "IsGlobal" = $6,
         "ProductId" = $7,
         "IsActive" = $8,
         "LastUpdatedOn" = NOW()
     WHERE "Id" = $9`,
    [
      data.Code.trim().toUpperCase(),
      data.Type,
      data.Value,
      data.StartDate,
      data.EndDate,
      data.IsGlobal,
      data.IsGlobal ? null : data.ProductId || null,
      data.IsActive !== false,
      id,
    ]
  );
}

export async function toggleCouponStatus(id: number): Promise<void> {
  await query(`UPDATE "Coupons" SET "IsActive" = NOT "IsActive" WHERE "Id" = $1`, [id]);
}
