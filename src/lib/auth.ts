import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { query } from "./db";
import type { AppUser } from "@/types";

const SESSION_COOKIE = "agha_session";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || "eaglesteam-agha-clothes-super-secret-jwt-key-2026";
  return new TextEncoder().encode(secret);
}

/**
 * Verifies both bcrypt hashes (Next.js) and ASP.NET Core Identity V3 PBKDF2 hashes!
 */
export async function verifyPassword(password: string, storedHash: string | null): Promise<boolean> {
  if (!storedHash) return false;

  if (storedHash.startsWith("$2")) {
    return bcrypt.compare(password, storedHash);
  }

  try {
    const buf = Buffer.from(storedHash, "base64");
    if (buf.length < 13) return false;
    const formatMarker = buf[0];
    if (formatMarker === 0x01) {
      const prf = buf.readUInt32BE(1);
      const iterCount = buf.readUInt32BE(5);
      const saltLen = buf.readUInt32BE(9);
      if (saltLen < 8 || buf.length < 13 + saltLen) return false;

      const salt = buf.subarray(13, 13 + saltLen);
      const expectedSubkey = buf.subarray(13 + saltLen);
      const digest = prf === 0 ? "sha1" : prf === 1 ? "sha256" : "sha512";

      const actualSubkey = crypto.pbkdf2Sync(password, salt, iterCount, expectedSubkey.length, digest);
      return crypto.timingSafeEqual(actualSubkey, expectedSubkey);
    } else if (formatMarker === 0x00 && buf.length === 49) {
      const salt = buf.subarray(1, 17);
      const expectedSubkey = buf.subarray(17, 49);
      const actualSubkey = crypto.pbkdf2Sync(password, salt, 1000, 32, "sha1");
      return crypto.timingSafeEqual(actualSubkey, expectedSubkey);
    }
  } catch {
    return false;
  }

  return false;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export interface SessionPayload {
  userId: string;
  email: string;
  userName: string;
  roles: string[];
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return {
      userId: String(payload.userId || ""),
      email: String(payload.email || ""),
      userName: String(payload.userName || ""),
      roles: Array.isArray(payload.roles) ? payload.roles.map(String) : [],
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await createSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function authenticateUser(emailOrUsername: string, password: string): Promise<AppUser | null> {
  const normalized = emailOrUsername.trim().toUpperCase();

  const res = await query(
    `SELECT "Id", "UserName", "Email", "FirstName", "LastName", "EmailConfirmed", "IsDeleted", "PasswordHash"
     FROM "AspNetUsers"
     WHERE ("NormalizedEmail" = $1 OR "NormalizedUserName" = $1) AND "IsDeleted" = FALSE
     LIMIT 1`,
    [normalized]
  );

  const user = res.rows[0];
  if (!user) return null;

  const valid = await verifyPassword(password, user.PasswordHash);
  if (!valid) return null;

  const rolesRes = await query<{ Name: string }>(
    `SELECT r."Name"
     FROM "AspNetUserRoles" ur
     INNER JOIN "AspNetRoles" r ON r."Id" = ur."RoleId"
     WHERE ur."UserId" = $1`,
    [user.Id]
  );

  const roles = rolesRes.rows.map((r) => r.Name);

  return {
    Id: user.Id,
    UserName: user.UserName || user.Email,
    Email: user.Email || user.UserName,
    FirstName: user.FirstName,
    LastName: user.LastName,
    EmailConfirmed: Boolean(user.EmailConfirmed),
    IsDeleted: Boolean(user.IsDeleted),
    Roles: roles,
  };
}

export async function registerUser(data: {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
}): Promise<{ ok: boolean; error?: string; user?: AppUser }> {
  const email = data.email.trim();
  const norm = email.toUpperCase();

  const existing = await query(
    `SELECT "Id" FROM "AspNetUsers" WHERE "NormalizedEmail" = $1 OR "NormalizedUserName" = $1 LIMIT 1`,
    [norm]
  );

  if (existing.rows.length > 0) {
    return { ok: false, error: "An account with this email already exists." };
  }

  const id = crypto.randomUUID();
  const passwordHash = await hashPassword(data.password);

  await query(
    `INSERT INTO "AspNetUsers" (
      "Id", "FirstName", "LastName", "IsDeleted", "UserName", "NormalizedUserName",
      "Email", "NormalizedEmail", "EmailConfirmed", "PasswordHash", "SecurityStamp", "ConcurrencyStamp",
      "PhoneNumber", "PhoneNumberConfirmed", "TwoFactorEnabled", "LockoutEnabled", "AccessFailedCount"
    ) VALUES ($1, $2, $3, FALSE, $4, $5, $4, $5, TRUE, $6, $7, $8, $9, FALSE, FALSE, FALSE, 0)`,
    [
      id,
      data.firstName?.trim() || null,
      data.lastName?.trim() || null,
      email,
      norm,
      passwordHash,
      crypto.randomUUID(),
      crypto.randomUUID(),
      data.phoneNumber?.trim() || null,
    ]
  );

  await query(
    `INSERT INTO "AspNetUserRoles" ("UserId", "RoleId")
     SELECT $1, "Id" FROM "AspNetRoles" WHERE "NormalizedName" = 'USER'
     ON CONFLICT DO NOTHING`,
    [id]
  );

  return {
    ok: true,
    user: {
      Id: id,
      UserName: email,
      Email: email,
      FirstName: data.firstName?.trim() || null,
      LastName: data.lastName?.trim() || null,
      EmailConfirmed: true,
      IsDeleted: false,
      Roles: ["User"],
    },
  };
}

export async function requireAdmin(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session || !session.roles.some((r) => r.toLowerCase() === "admin")) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}
