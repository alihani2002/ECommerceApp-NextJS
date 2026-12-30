import { Pool, PoolConfig } from "pg";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import crypto from "crypto";

function parseAdoPostgresString(connStr?: string): Partial<PoolConfig> {
  if (!connStr || connStr.startsWith("postgres://") || connStr.startsWith("postgresql://")) {
    return connStr ? { connectionString: connStr } : {};
  }
  const map: Record<string, string> = {};
  for (const part of connStr.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      map[part.slice(0, idx).trim().toLowerCase()] = part.slice(idx + 1).trim();
    }
  }
  return {
    host: map["server"] || map["host"],
    port: map["port"] ? Number(map["port"]) : 5432,
    database: map["database"],
    user: map["user id"] || map["username"] || map["user"] || map["uid"],
    password: map["password"] || map["pwd"],
  };
}

function buildPgConfig(useSsl: boolean): PoolConfig {
  const parsed = parseAdoPostgresString(process.env.POSTGRES_CONNECTION_STRING);
  const host = process.env.PG_HOST || parsed.host || "localhost";
  const port = Number(process.env.PG_PORT || parsed.port || 5432);
  const database = process.env.PG_DATABASE || parsed.database || "postgres";
  const user = process.env.PG_USER || parsed.user || "postgres";
  const password = process.env.PG_PASSWORD || parsed.password || "";

  const base: PoolConfig =
    process.env.DATABASE_URL && !process.env.PG_HOST
      ? { connectionString: process.env.DATABASE_URL }
      : { host, port, database, user, password };

  return {
    ...base,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 20000,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
  };
}

declare global {
  // eslint-disable-next-line no-var
  var __pgPoolPromise: Promise<Pool> | undefined;
  // eslint-disable-next-line no-var
  var __pgSchemaInitialized: boolean | undefined;
}

async function createConnectedPool(): Promise<Pool> {
  const sslMode = (process.env.PG_SSL_MODE || "prefer").toLowerCase();
  if (sslMode === "disable") {
    const p = new Pool(buildPgConfig(false));
    await p.query("SELECT 1");
    return p;
  }

  // "prefer" or "require": try SSL first, fall back to non-SSL if server does not support SSL
  try {
    const sslPool = new Pool(buildPgConfig(true));
    await sslPool.query("SELECT 1");
    return sslPool;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (sslMode === "prefer" && /does not support SSL|SSL|EPROTO|handshake/i.test(msg)) {
      const plainPool = new Pool(buildPgConfig(false));
      await plainPool.query("SELECT 1");
      return plainPool;
    }
    throw err;
  }
}

const isWorkers =
  typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

// Cloudflare Workers cannot reuse I/O objects (sockets) across requests, so the
// pool is scoped to one request: every query in that request shares its
// connections instead of paying a new TCP + TLS + auth handshake each time.
let workersSsl: boolean | undefined;
const requestPools = new WeakMap<object, Promise<Pool>>();

async function createWorkersPool(): Promise<Pool> {
  if (workersSsl === undefined) {
    const p = await createConnectedPool();
    workersSsl = !!(p.options as { ssl?: unknown }).ssl;
    p.options.max = 3;
    p.options.idleTimeoutMillis = 1000;
    return p;
  }
  return new Pool({ ...buildPgConfig(workersSsl), max: 3, idleTimeoutMillis: 1000 });
}

function getWorkersPool(): Promise<Pool> {
  const { ctx } = getCloudflareContext();
  let pool = requestPools.get(ctx);
  if (!pool) {
    pool = createWorkersPool();
    requestPools.set(ctx, pool);
    pool.catch(() => requestPools.delete(ctx));
  }
  return pool;
}

// Skips the DDL + seed round trips when the database is already set up.
// Add any new table to this check, otherwise it will never be created.
async function ensureSchemaIfMissing(pool: Pool): Promise<void> {
  const res = await pool.query(
    `SELECT to_regclass('"SiteSettings"') IS NOT NULL
        AND to_regclass('"UploadedMedia"') IS NOT NULL
        AND to_regclass('"PageViews"') IS NOT NULL AS ready`
  );
  if (!res.rows[0]?.ready) await ensureSchema(pool);
}

export async function getDb(): Promise<Pool> {
  let pool: Pool;
  if (isWorkers) {
    pool = await getWorkersPool();
  } else {
    if (!global.__pgPoolPromise) {
      global.__pgPoolPromise = createConnectedPool().catch((err) => {
        global.__pgPoolPromise = undefined;
        throw err;
      });
    }
    pool = await global.__pgPoolPromise;
  }
  if (!global.__pgSchemaInitialized) {
    global.__pgSchemaInitialized = true;
    await ensureSchemaIfMissing(pool).catch((err) => {
      global.__pgSchemaInitialized = false;
      console.error("PostgreSQL schema initialization warning:", err);
    });
  }
  return pool;
}

export async function query<T = Record<string, any>>(
  text: string,
  params?: unknown[]
): Promise<{ rows: T[]; rowCount: number }> {
  const pool = await getDb();
  const res = await pool.query(text, params);
  return { rows: res.rows as T[], rowCount: res.rowCount ?? res.rows.length };
}

export async function ensureSchema(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "AspNetRoles" (
      "Id" VARCHAR(450) PRIMARY KEY,
      "Name" VARCHAR(256) NULL,
      "NormalizedName" VARCHAR(256) NULL,
      "ConcurrencyStamp" TEXT NULL
    );

    CREATE TABLE IF NOT EXISTS "AspNetUsers" (
      "Id" VARCHAR(450) PRIMARY KEY,
      "FirstName" TEXT NULL,
      "LastName" TEXT NULL,
      "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE,
      "UserName" VARCHAR(256) NULL,
      "NormalizedUserName" VARCHAR(256) NULL,
      "Email" VARCHAR(256) NULL,
      "NormalizedEmail" VARCHAR(256) NULL,
      "EmailConfirmed" BOOLEAN NOT NULL DEFAULT TRUE,
      "PasswordHash" TEXT NULL,
      "SecurityStamp" TEXT NULL,
      "ConcurrencyStamp" TEXT NULL,
      "PhoneNumber" TEXT NULL,
      "PhoneNumberConfirmed" BOOLEAN NOT NULL DEFAULT FALSE,
      "TwoFactorEnabled" BOOLEAN NOT NULL DEFAULT FALSE,
      "LockoutEnd" TIMESTAMPTZ NULL,
      "LockoutEnabled" BOOLEAN NOT NULL DEFAULT FALSE,
      "AccessFailedCount" INT NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS "AspNetUserRoles" (
      "UserId" VARCHAR(450) NOT NULL REFERENCES "AspNetUsers"("Id") ON DELETE CASCADE,
      "RoleId" VARCHAR(450) NOT NULL REFERENCES "AspNetRoles"("Id") ON DELETE CASCADE,
      PRIMARY KEY ("UserId", "RoleId")
    );

    CREATE TABLE IF NOT EXISTS "Categories" (
      "Id" SERIAL PRIMARY KEY,
      "Name" TEXT NOT NULL,
      "Description" TEXT NULL,
      "ImageUrl" TEXT NULL,
      "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE,
      "CreatedById" TEXT NULL,
      "CreatedOn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "LastUpdatedById" TEXT NULL,
      "LastUpdatedOn" TIMESTAMPTZ NULL
    );

    CREATE TABLE IF NOT EXISTS "WoodColors" (
      "Id" SERIAL PRIMARY KEY,
      "Name" TEXT NOT NULL,
      "ImageUrl" TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "Products" (
      "Id" SERIAL PRIMARY KEY,
      "Name" TEXT NOT NULL,
      "Description" TEXT NULL,
      "BasePrice" NUMERIC(18,2) NULL,
      "Stock" INT NOT NULL DEFAULT 0,
      "TrackInventory" BOOLEAN NOT NULL DEFAULT FALSE,
      "ContinueSellingWhenOutOfStock" BOOLEAN NOT NULL DEFAULT TRUE,
      "Sku" VARCHAR(100) NULL,
      "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
      "ShippingPrice" NUMERIC(18,2) NOT NULL DEFAULT 0,
      "HasFreeShipping" BOOLEAN NOT NULL DEFAULT FALSE,
      "CategoryId" INT NULL REFERENCES "Categories"("Id") ON DELETE SET NULL,
      "DiscountPercentage" NUMERIC(18,2) NULL,
      "DiscountExpiryDate" TIMESTAMPTZ NULL,
      "DisplayOrder" INT NOT NULL DEFAULT 0,
      "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE,
      "CreatedById" TEXT NULL,
      "CreatedOn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "LastUpdatedById" TEXT NULL,
      "LastUpdatedOn" TIMESTAMPTZ NULL
    );

    CREATE TABLE IF NOT EXISTS "ProductImages" (
      "Id" SERIAL PRIMARY KEY,
      "ImageUrl" TEXT NOT NULL,
      "ProductId" INT NOT NULL REFERENCES "Products"("Id") ON DELETE CASCADE,
      "DisplayOrder" INT NOT NULL DEFAULT 0,
      "WoodColorId" INT NULL,
      "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE,
      "CreatedById" TEXT NULL,
      "CreatedOn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "LastUpdatedById" TEXT NULL,
      "LastUpdatedOn" TIMESTAMPTZ NULL
    );

    CREATE TABLE IF NOT EXISTS "ProductSizes" (
      "Id" SERIAL PRIMARY KEY,
      "SizeName" TEXT NOT NULL,
      "Price" NUMERIC(18,2) NOT NULL DEFAULT 0,
      "Sku" VARCHAR(100) NULL,
      "Stock" INT NOT NULL DEFAULT 0,
      "MinHeightCm" INT NULL,
      "MaxHeightCm" INT NULL,
      "MinWeightKg" INT NULL,
      "MaxWeightKg" INT NULL,
      "TrackInventory" BOOLEAN NOT NULL DEFAULT FALSE,
      "ContinueSellingWhenOutOfStock" BOOLEAN NOT NULL DEFAULT TRUE,
      "ProductId" INT NOT NULL REFERENCES "Products"("Id") ON DELETE CASCADE,
      "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE,
      "CreatedById" TEXT NULL,
      "CreatedOn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "LastUpdatedById" TEXT NULL,
      "LastUpdatedOn" TIMESTAMPTZ NULL
    );

    CREATE TABLE IF NOT EXISTS "CartItems" (
      "Id" SERIAL PRIMARY KEY,
      "UserId" TEXT NOT NULL,
      "ProductId" INT NOT NULL REFERENCES "Products"("Id") ON DELETE CASCADE,
      "Quantity" INT NOT NULL DEFAULT 1,
      "ProductSizeId" INT NULL,
      "WoodColorId" INT NULL,
      "DateCreated" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS "Coupons" (
      "Id" SERIAL PRIMARY KEY,
      "Code" TEXT NOT NULL,
      "Type" INT NOT NULL DEFAULT 0,
      "Value" NUMERIC(18,2) NOT NULL DEFAULT 0,
      "StartDate" TIMESTAMPTZ NOT NULL,
      "EndDate" TIMESTAMPTZ NOT NULL,
      "IsGlobal" BOOLEAN NOT NULL DEFAULT TRUE,
      "ProductId" INT NULL,
      "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
      "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE,
      "CreatedById" TEXT NULL,
      "CreatedOn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "LastUpdatedById" TEXT NULL,
      "LastUpdatedOn" TIMESTAMPTZ NULL
    );

    CREATE TABLE IF NOT EXISTS "Orders" (
      "Id" SERIAL PRIMARY KEY,
      "UserId" VARCHAR(450) NULL,
      "OrderDate" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "TotalAmount" NUMERIC(18,2) NOT NULL DEFAULT 0,
      "CouponId" INT NULL,
      "DiscountAmount" NUMERIC(18,2) NOT NULL DEFAULT 0,
      "Status" INT NOT NULL DEFAULT 0,
      "RequiredAddress" TEXT NOT NULL,
      "RequiredPhoneNumber" TEXT NOT NULL,
      "FirstName" TEXT NULL,
      "LastName" TEXT NULL,
      "CompanyName" TEXT NULL,
      "Country" TEXT NULL,
      "AddressLine2" TEXT NULL,
      "State" TEXT NULL,
      "PostZip" TEXT NULL,
      "Email" TEXT NULL,
      "OrderNotes" TEXT NULL,
      "IsSeenByAdmin" BOOLEAN NOT NULL DEFAULT FALSE,
      "SeenAt" TIMESTAMPTZ NULL,
      "EstimatedDeliveryTime" TIMESTAMPTZ NULL,
      "IsDeleted" BOOLEAN NOT NULL DEFAULT FALSE,
      "BostaDeliveryId" TEXT NULL,
      "BostaTrackingNumber" TEXT NULL,
      "BostaStateCode" INT NULL,
      "BostaStateName" TEXT NULL,
      "BostaExceptionReason" TEXT NULL,
      "BostaUpdatedAtUtc" TIMESTAMPTZ NULL
    );

    CREATE TABLE IF NOT EXISTS "OrderItems" (
      "Id" SERIAL PRIMARY KEY,
      "OrderId" INT NOT NULL REFERENCES "Orders"("Id") ON DELETE CASCADE,
      "ProductId" INT NOT NULL,
      "ProductName" TEXT NOT NULL,
      "SizeName" TEXT NULL,
      "Price" NUMERIC(18,2) NOT NULL DEFAULT 0,
      "Quantity" INT NOT NULL DEFAULT 1,
      "ShippingPrice" NUMERIC(18,2) NOT NULL DEFAULT 0,
      "WoodColorId" INT NULL,
      "WoodColorName" TEXT NULL
    );

    CREATE TABLE IF NOT EXISTS "ShippingRates" (
      "Id" SERIAL PRIMARY KEY,
      "Governorate" VARCHAR(100) NOT NULL UNIQUE,
      "Price" NUMERIC(18,2) NOT NULL DEFAULT 100
    );

    CREATE TABLE IF NOT EXISTS "SiteSettings" (
      "Id" SERIAL PRIMARY KEY,
      "BrandName" VARCHAR(100) NOT NULL DEFAULT 'Agha-Clothes.eg',
      "Tagline" VARCHAR(250) NULL DEFAULT 'Agha Clothes',
      "Description" VARCHAR(500) NULL,
      "LogoUrl" VARCHAR(500) NULL,
      "FaviconUrl" VARCHAR(500) NULL,
      "HeroImageUrl" VARCHAR(500) NULL,
      "HeroImagesJson" TEXT NULL,
      "HeroVideoUrl" VARCHAR(1000) NULL,
      "HeroMediaType" VARCHAR(30) NOT NULL DEFAULT 'carousel',
      "HeroMediaFit" VARCHAR(30) NOT NULL DEFAULT 'natural',
      "HeroAutoPlayInterval" INT NOT NULL DEFAULT 5,
      "HeroTitle" VARCHAR(160) NULL DEFAULT 'AGHA',
      "HeroSubtitle" VARCHAR(160) NULL DEFAULT 'CLOTHES',
      "HeroDescription" VARCHAR(500) NULL DEFAULT 'Discover our latest collection.',
      "HeroPrimaryColor" VARCHAR(80) NOT NULL DEFAULT '#ffffff',
      "HeroSecondaryColor" VARCHAR(80) NOT NULL DEFAULT '#000000',
      "HeroOverlayColor" VARCHAR(80) NOT NULL DEFAULT 'transparent',
      "HeroOverlayOpacity" NUMERIC(18,2) NOT NULL DEFAULT 0,
      "HeroTitleFontSize" INT NOT NULL DEFAULT 110,
      "HeroTitleVerticalOffset" INT NOT NULL DEFAULT 0,
      "HeroTitleAlignment" VARCHAR(20) NOT NULL DEFAULT 'center',
      "WhatsAppNumber" VARCHAR(40) NULL DEFAULT '201098258326',
      "ContactEmail" VARCHAR(254) NULL DEFAULT 'AGHAEG96@GMAIL.COM',
      "PhoneNumber" VARCHAR(100) NULL DEFAULT '01098258326 - 01095912877',
      "Address" VARCHAR(250) NULL DEFAULT 'Al-Menofia',
      "InstagramUrl" VARCHAR(500) NULL,
      "FacebookUrl" VARCHAR(500) NULL,
      "TikTokUrl" VARCHAR(500) NULL,
      "XUrl" VARCHAR(500) NULL,
      "TelegramBotToken" VARCHAR(200) NULL,
      "TelegramChatIds" VARCHAR(2000) NULL,
      "BostaEnabled" BOOLEAN NOT NULL DEFAULT FALSE,
      "BostaApiKey" VARCHAR(200) NULL,
      "BostaUseStaging" BOOLEAN NOT NULL DEFAULT FALSE,
      "BostaWebhookSecret" VARCHAR(100) NULL,
      "BostaAllowOpenPackage" BOOLEAN NOT NULL DEFAULT FALSE,
      "BostaAutoCreate" BOOLEAN NOT NULL DEFAULT FALSE,
      "BostaAutoUpdateRates" BOOLEAN NOT NULL DEFAULT FALSE,
      "BostaPickupGovernorate" VARCHAR(100) NULL DEFAULT 'Monufia',
      "BostaRateMarkup" NUMERIC(18,2) NOT NULL DEFAULT 0,
      "BostaRatesUpdatedAtUtc" TIMESTAMPTZ NULL,
      "BostaRatesLastResult" VARCHAR(500) NULL,
      "MetaPixelEnabled" BOOLEAN NOT NULL DEFAULT FALSE,
      "MetaPixelId" VARCHAR(32) NULL,
      "GoogleVerificationCode" VARCHAR(255) NULL DEFAULT 's0XL8jxZNPYhEpcI6OVqwoK1xw6TOAIsNdJkD-2UoGw',
      "BingVerificationCode" VARCHAR(255) NULL,
      "MetaKeywords" VARCHAR(1000) NULL DEFAULT 'agha, agha eg, agha clothes, آغا, ملابس آغا, hoodies, oversized t-shirts, streetwear egypt, online shopping egypt, تيشرتات, هوديز رجالي',
      "EnableSearchEngineIndexing" BOOLEAN NOT NULL DEFAULT TRUE,
      "RobotsCustomContent" VARCHAR(2000) NULL,
      "CanonicalDomain" VARCHAR(255) NULL DEFAULT 'https://agha-eg.tryasp.net',
      "UpdatedAtUtc" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS "TelegramOrderMessages" (
      "Id" SERIAL PRIMARY KEY,
      "OrderId" INT NOT NULL REFERENCES "Orders"("Id") ON DELETE CASCADE,
      "ChatId" VARCHAR(64) NOT NULL,
      "MessageId" INT NOT NULL,
      "IsPhoto" BOOLEAN NOT NULL DEFAULT FALSE
    );

    CREATE TABLE IF NOT EXISTS "Visitors" (
      "Id" SERIAL PRIMARY KEY,
      "VisitorIdentifier" VARCHAR(100) NOT NULL,
      "VisitDate" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "IpAddress" VARCHAR(50) NULL,
      "UserAgent" VARCHAR(500) NULL
    );

    CREATE TABLE IF NOT EXISTS "PageViews" (
      "Id" BIGSERIAL PRIMARY KEY,
      "VisitorId" VARCHAR(100) NOT NULL,
      "PageType" INT NOT NULL,
      "ProductId" INT NULL,
      "ViewDate" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "Referrer" VARCHAR(300) NULL
    );

    CREATE INDEX IF NOT EXISTS "IX_PageViews_ViewDate_PageType" ON "PageViews" ("ViewDate", "PageType");
    CREATE INDEX IF NOT EXISTS "IX_PageViews_ProductId_ViewDate" ON "PageViews" ("ProductId", "ViewDate");

    CREATE TABLE IF NOT EXISTS "UploadedMedia" (
      "Id" VARCHAR(64) PRIMARY KEY,
      "FileName" VARCHAR(255) NOT NULL,
      "ContentType" VARCHAR(100) NOT NULL,
      "Data" BYTEA NOT NULL,
      "CreatedAtUtc" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await seedDefaults(pool);
}

async function seedDefaults(pool: Pool): Promise<void> {
  // 1. Seed ShippingRates
  const ratesCount = await pool.query('SELECT COUNT(1)::int AS cnt FROM "ShippingRates"');
  if ((ratesCount.rows[0]?.cnt ?? 0) === 0) {
    const defaultRates = [
      ["Cairo", 100], ["Giza", 100], ["Qalyubia", 100], ["Alexandria", 100],
      ["Port Said", 100], ["Suez", 100], ["Ismailia", 100], ["Damietta", 100],
      ["Dakahlia", 100], ["Sharqia", 100], ["Gharbia", 100], ["Monufia", 80],
      ["Beheira", 100], ["Kafr El Sheikh", 100], ["Faiyum", 120], ["Beni Suef", 120],
      ["Minya", 120], ["Assiut", 120], ["Sohag", 140], ["Qena", 140],
      ["Luxor", 140], ["Aswan", 140], ["Red Sea", 140], ["New Valley", 140],
      ["Matrouh", 140], ["North Sinai", 140], ["South Sinai", 140],
    ] as const;

    for (const [gov, price] of defaultRates) {
      await pool.query(
        'INSERT INTO "ShippingRates" ("Governorate", "Price") VALUES ($1, $2) ON CONFLICT ("Governorate") DO NOTHING',
        [gov, price]
      );
    }
  }

  // 2. Seed SiteSettings
  const settingsCount = await pool.query('SELECT COUNT(1)::int AS cnt FROM "SiteSettings"');
  if ((settingsCount.rows[0]?.cnt ?? 0) === 0) {
    await pool.query(`
      INSERT INTO "SiteSettings" ("BrandName", "Tagline", "HeroTitle", "HeroSubtitle", "HeroDescription")
      VALUES ('Agha-Clothes.eg', 'Agha Clothes', 'AGHA', 'CLOTHES', 'Discover our latest collection.')
    `);
  }

  // 3. Seed Roles & Default Admin User (admin@gmail.com / P@ssword123)
  const adminRoleCheck = await pool.query('SELECT "Id" FROM "AspNetRoles" WHERE "NormalizedName" = $1', ["ADMIN"]);
  let adminRoleId = adminRoleCheck.rows[0]?.Id;
  if (!adminRoleId) {
    adminRoleId = crypto.randomUUID();
    await pool.query(
      'INSERT INTO "AspNetRoles" ("Id", "Name", "NormalizedName", "ConcurrencyStamp") VALUES ($1, $2, $3, $4)',
      [adminRoleId, "Admin", "ADMIN", crypto.randomUUID()]
    );
  }

  const userRoleCheck = await pool.query('SELECT "Id" FROM "AspNetRoles" WHERE "NormalizedName" = $1', ["USER"]);
  if (userRoleCheck.rows.length === 0) {
    await pool.query(
      'INSERT INTO "AspNetRoles" ("Id", "Name", "NormalizedName", "ConcurrencyStamp") VALUES ($1, $2, $3, $4)',
      [crypto.randomUUID(), "User", "USER", crypto.randomUUID()]
    );
  }

  const adminUserCheck = await pool.query(
    'SELECT "Id" FROM "AspNetUsers" WHERE "NormalizedEmail" = $1',
    ["ADMIN@GMAIL.COM"]
  );
  if (adminUserCheck.rows.length === 0) {
    const bcryptMod = await import("bcryptjs");
    const bcryptLib = bcryptMod.default || bcryptMod;
    const hash = await bcryptLib.hash("P@ssword123", 10);
    const adminId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO "AspNetUsers" (
        "Id", "FirstName", "LastName", "IsDeleted", "UserName", "NormalizedUserName",
        "Email", "NormalizedEmail", "EmailConfirmed", "PasswordHash", "SecurityStamp", "ConcurrencyStamp",
        "PhoneNumberConfirmed", "TwoFactorEnabled", "LockoutEnabled", "AccessFailedCount"
      ) VALUES ($1, 'Admin', 'User', FALSE, 'admin@gmail.com', 'ADMIN@GMAIL.COM', 'admin@gmail.com', 'ADMIN@GMAIL.COM', TRUE, $2, $3, $4, TRUE, FALSE, FALSE, 0)`,
      [adminId, hash, crypto.randomUUID(), crypto.randomUUID()]
    );
    await pool.query(
      'INSERT INTO "AspNetUserRoles" ("UserId", "RoleId") VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [adminId, adminRoleId]
    );
  }
}
