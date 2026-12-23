import crypto from "crypto";
import { query } from "./db";

/**
 * Serverless-ready file/image upload service compatible with Vercel & Cloudflare!
 * 1. If NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided, uploads directly to Supabase Storage via REST API.
 * 2. Otherwise, stores the binary media in PostgreSQL `"UploadedMedia"` and returns `/api/media/{id}`.
 */
export async function uploadMediaFile(file: File | null | undefined, folder = "portfolio/images"): Promise<string | null> {
  if (!file || file.size === 0) return null;

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const contentType = file.type || "application/octet-stream";
  const extMatch = file.name.match(/\.[a-zA-Z0-9]+$/);
  const ext = extMatch ? extMatch[0].toLowerCase() : ".jpg";
  const uniqueId = `${crypto.randomUUID()}${ext}`;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || "uploads";

  if (supabaseUrl && supabaseKey) {
    const objectPath = `${folder.replace(/^\/+|\/+$/g, "")}/${uniqueId}`;
    const uploadEndpoint = `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/${bucket}/${objectPath}`;
    const res = await fetch(uploadEndpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${supabaseKey}`,
        apikey: supabaseKey,
        "Content-Type": contentType,
        "x-upsert": "true",
      },
      body: buffer,
    });
    if (res.ok) {
      return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${bucket}/${objectPath}`;
    }
    console.warn("Supabase storage upload failed, falling back to PostgreSQL media table:", await res.text());
  }

  await query(
    `INSERT INTO "UploadedMedia" ("Id", "FileName", "ContentType", "Data", "CreatedAtUtc")
     VALUES ($1, $2, $3, $4, NOW())`,
    [uniqueId, file.name.slice(0, 255), contentType.slice(0, 100), buffer]
  );

  return `/api/media/${uniqueId}`;
}
