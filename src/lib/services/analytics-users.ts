import { query } from "../db";
import { PageViewType } from "@/types";
import type { AppUser } from "@/types";

export async function trackVisitorAndPageView(params: {
  visitorId: string;
  pageType: PageViewType;
  productId?: number | null;
  referrer?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<void> {
  if (!params.visitorId) return;
  try {
    const vid = params.visitorId.slice(0, 100);

    await query(
      `INSERT INTO "Visitors" ("VisitorIdentifier", "VisitDate", "IpAddress", "UserAgent")
       SELECT $1::varchar(100), NOW(), $2::varchar(50), $3::varchar(500)
       WHERE NOT EXISTS (
         SELECT 1 FROM "Visitors"
         WHERE "VisitorIdentifier" = $1::varchar(100)
           AND ("VisitDate" AT TIME ZONE 'UTC')::date = (NOW() AT TIME ZONE 'UTC')::date
       )`,
      [vid, params.ipAddress?.slice(0, 50) || null, params.userAgent?.slice(0, 500) || null]
    );

    await query(
      `INSERT INTO "PageViews" ("VisitorId", "PageType", "ProductId", "ViewDate", "Referrer")
       VALUES ($1, $2, $3, NOW(), $4)`,
      [vid, params.pageType, params.productId || null, params.referrer?.slice(0, 300) || null]
    );
  } catch {
    // Silent fail on tracking
  }
}

export async function getVisitorCounts(): Promise<{ today: number; allTime: number }> {
  const [todayRes, allRes] = await Promise.all([
    query<{ cnt: number }>(`
      SELECT COUNT(DISTINCT "VisitorIdentifier")::int AS cnt
      FROM "Visitors"
      WHERE ("VisitDate" AT TIME ZONE 'UTC')::date = (NOW() AT TIME ZONE 'UTC')::date
    `),
    query<{ cnt: number }>(`SELECT COUNT(DISTINCT "VisitorIdentifier")::int AS cnt FROM "Visitors"`),
  ]);
  return {
    today: Number(todayRes.rows[0]?.cnt ?? 0),
    allTime: Number(allRes.rows[0]?.cnt ?? 0),
  };
}

export interface TrafficReport {
  from: string;
  to: string;
  totalUniqueVisitors: number;
  home: { views: number; uniqueVisitors: number };
  shop: { views: number; uniqueVisitors: number };
  cart: { views: number; uniqueVisitors: number };
  productViewers: number;
  addToCartVisitors: number;
  checkoutVisitors: number;
  orderPlacedVisitors: number;
  ordersCreated: number;
  products: Array<{
    productId: number;
    productName: string;
    views: number;
    uniqueVisitors: number;
    addToCartVisitors: number;
  }>;
  days: Array<{
    date: string;
    homeVisitors: number;
    shopVisitors: number;
    productVisitors: number;
    checkoutVisitors: number;
    orderPlacedVisitors: number;
  }>;
}

export async function getAnalyticsReport(fromDate: Date, toDate: Date): Promise<TrafficReport> {
  const start = new Date(Date.UTC(fromDate.getUTCFullYear(), fromDate.getUTCMonth(), fromDate.getUTCDate()));
  const endExclusive = new Date(Date.UTC(toDate.getUTCFullYear(), toDate.getUTCMonth(), toDate.getUTCDate() + 1));

  const [totalRes, byTypeRes, ordersRes, prodRowsRes, prodNamesRes, dayRowsRes] = await Promise.all([
    query<{ cnt: number }>(
      `SELECT COUNT(DISTINCT "VisitorId")::int AS cnt FROM "PageViews" WHERE "ViewDate" >= $1 AND "ViewDate" < $2`,
      [start, endExclusive]
    ),
    query(
      `SELECT "PageType", COUNT(1)::int AS "Views", COUNT(DISTINCT "VisitorId")::int AS "UniqueVisitors"
       FROM "PageViews"
       WHERE "ViewDate" >= $1 AND "ViewDate" < $2
       GROUP BY "PageType"`,
      [start, endExclusive]
    ),
    query<{ cnt: number }>(
      `SELECT COUNT(1)::int AS cnt FROM "Orders" WHERE "OrderDate" >= $1 AND "OrderDate" < $2 AND "IsDeleted" = FALSE`,
      [start, endExclusive]
    ),
    query(
      `SELECT "ProductId", "PageType", COUNT(1)::int AS "Views", COUNT(DISTINCT "VisitorId")::int AS "UniqueVisitors"
       FROM "PageViews"
       WHERE "ViewDate" >= $1 AND "ViewDate" < $2
         AND "ProductId" IS NOT NULL
         AND "PageType" IN (3, 4)
       GROUP BY "ProductId", "PageType"`,
      [start, endExclusive]
    ),
    query(`SELECT "Id", "Name" FROM "Products"`),
    query(
      `SELECT ("ViewDate" AT TIME ZONE 'UTC')::date AS "DayDate", "PageType", COUNT(DISTINCT "VisitorId")::int AS "UniqueVisitors"
       FROM "PageViews"
       WHERE "ViewDate" >= $1 AND "ViewDate" < $2
       GROUP BY ("ViewDate" AT TIME ZONE 'UTC')::date, "PageType"
       ORDER BY "DayDate" DESC`,
      [start, endExclusive]
    ),
  ]);

  const byType = new Map<number, { views: number; uniqueVisitors: number }>();
  for (const r of byTypeRes.rows) {
    byType.set(Number(r.PageType), {
      views: Number(r.Views ?? 0),
      uniqueVisitors: Number(r.UniqueVisitors ?? 0),
    });
  }
  const stat = (t: PageViewType) => byType.get(t) || { views: 0, uniqueVisitors: 0 };

  const namesMap = new Map<number, string>();
  for (const p of prodNamesRes.rows) {
    namesMap.set(Number(p.Id), String(p.Name));
  }

  const prodStatsMap = new Map<
    number,
    { productId: number; productName: string; views: number; uniqueVisitors: number; addToCartVisitors: number }
  >();
  for (const r of prodRowsRes.rows) {
    const pid = Number(r.ProductId);
    if (!prodStatsMap.has(pid)) {
      prodStatsMap.set(pid, {
        productId: pid,
        productName: namesMap.get(pid) || `Product #${pid}`,
        views: 0,
        uniqueVisitors: 0,
        addToCartVisitors: 0,
      });
    }
    const entry = prodStatsMap.get(pid)!;
    if (Number(r.PageType) === PageViewType.Product) {
      entry.views += Number(r.Views ?? 0);
      entry.uniqueVisitors += Number(r.UniqueVisitors ?? 0);
    } else if (Number(r.PageType) === PageViewType.AddToCart) {
      entry.addToCartVisitors += Number(r.UniqueVisitors ?? 0);
    }
  }

  const daysMap = new Map<
    string,
    {
      date: string;
      homeVisitors: number;
      shopVisitors: number;
      productVisitors: number;
      checkoutVisitors: number;
      orderPlacedVisitors: number;
    }
  >();
  for (const r of dayRowsRes.rows) {
    const dStr = new Date(r.DayDate).toISOString().slice(0, 10);
    if (!daysMap.has(dStr)) {
      daysMap.set(dStr, {
        date: dStr,
        homeVisitors: 0,
        shopVisitors: 0,
        productVisitors: 0,
        checkoutVisitors: 0,
        orderPlacedVisitors: 0,
      });
    }
    const d = daysMap.get(dStr)!;
    const pt = Number(r.PageType);
    const u = Number(r.UniqueVisitors ?? 0);
    if (pt === PageViewType.Home) d.homeVisitors += u;
    else if (pt === PageViewType.Shop) d.shopVisitors += u;
    else if (pt === PageViewType.Product) d.productVisitors += u;
    else if (pt === PageViewType.Checkout) d.checkoutVisitors += u;
    else if (pt === PageViewType.OrderPlaced) d.orderPlacedVisitors += u;
  }

  return {
    from: start.toISOString().slice(0, 10),
    to: new Date(endExclusive.getTime() - 86400000).toISOString().slice(0, 10),
    totalUniqueVisitors: Number(totalRes.rows[0]?.cnt ?? 0),
    home: stat(PageViewType.Home),
    shop: stat(PageViewType.Shop),
    cart: stat(PageViewType.Cart),
    productViewers: stat(PageViewType.Product).uniqueVisitors,
    addToCartVisitors: stat(PageViewType.AddToCart).uniqueVisitors,
    checkoutVisitors: stat(PageViewType.Checkout).uniqueVisitors,
    orderPlacedVisitors: stat(PageViewType.OrderPlaced).uniqueVisitors,
    ordersCreated: Number(ordersRes.rows[0]?.cnt ?? 0),
    products: Array.from(prodStatsMap.values()).sort(
      (a, b) => b.uniqueVisitors - a.uniqueVisitors || b.views - a.views
    ),
    days: Array.from(daysMap.values()).sort((a, b) => b.date.localeCompare(a.date)),
  };
}

// --- Users management ---
export async function getAllUsers(): Promise<AppUser[]> {
  const [usersRes, rolesRes] = await Promise.all([
    query(`SELECT "Id", "UserName", "Email", "FirstName", "LastName", "EmailConfirmed", "IsDeleted" FROM "AspNetUsers" ORDER BY "Email" ASC`),
    query(`
      SELECT ur."UserId", r."Name"
      FROM "AspNetUserRoles" ur
      INNER JOIN "AspNetRoles" r ON r."Id" = ur."RoleId"
    `),
  ]);

  const rolesByUser = new Map<string, string[]>();
  for (const r of rolesRes.rows) {
    const uid = String(r.UserId);
    if (!rolesByUser.has(uid)) rolesByUser.set(uid, []);
    rolesByUser.get(uid)!.push(String(r.Name));
  }

  return usersRes.rows.map((u) => ({
    Id: String(u.Id),
    UserName: String(u.UserName || u.Email || "User"),
    Email: String(u.Email || ""),
    FirstName: u.FirstName ? String(u.FirstName) : null,
    LastName: u.LastName ? String(u.LastName) : null,
    EmailConfirmed: Boolean(u.EmailConfirmed),
    IsDeleted: Boolean(u.IsDeleted),
    Roles: rolesByUser.get(String(u.Id)) || [],
  }));
}

export async function toggleUserEmailConfirmation(id: string): Promise<void> {
  await query(`UPDATE "AspNetUsers" SET "EmailConfirmed" = NOT "EmailConfirmed" WHERE "Id" = $1`, [id]);
}

export async function toggleUserSoftDelete(id: string): Promise<void> {
  await query(`UPDATE "AspNetUsers" SET "IsDeleted" = NOT "IsDeleted" WHERE "Id" = $1`, [id]);
}
