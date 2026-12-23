import crypto from "crypto";
import { query } from "../db";
import { getSiteSettings, saveSiteSettings, getShippingRates } from "./settings";
import { OrderStatus, SHIPPING_ARABIC_NAMES, UNSERVED_GOVERNORATES } from "@/types";
import type { Order } from "@/types";

const PRODUCTION_URL = "https://app.bosta.co";
const STAGING_URL = "https://stg-app.bosta.co";
const SEND_TYPE = 10;

interface BostaCity {
  names: string[];
  code: string;
}

function normalizeCityName(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[\s\-_]+/g, " ")
    .replace(/أ/g, "ا")
    .replace(/إ/g, "ا")
    .replace(/ة/g, "ه");
}

function normalizePhone(phone?: string | null): string {
  let digits = (phone || "").replace(/[^\d+]/g, "");
  if (digits.startsWith("+20")) digits = "0" + digits.slice(3);
  else if (digits.startsWith("0020")) digits = "0" + digits.slice(4);
  else if (digits.startsWith("20") && digits.length === 12) digits = "0" + digits.slice(2);
  else if (digits.length === 10 && digits.startsWith("1")) digits = "0" + digits;
  return digits;
}

function unwrap(obj: Record<string, unknown> | null | undefined): unknown {
  if (obj && typeof obj === "object" && "data" in obj && obj.data != null) {
    return obj.data;
  }
  return obj;
}

async function sendBostaRequest(
  method: string,
  path: string,
  apiKey: string,
  staging: boolean,
  body?: unknown
): Promise<{ ok: boolean; json?: Record<string, unknown>; error: string }> {
  try {
    const url = (staging ? STAGING_URL : PRODUCTION_URL) + path;
    const headers: Record<string, string> = {
      Authorization: apiKey,
    };
    if (body !== undefined && body !== null) {
      headers["Content-Type"] = "application/json";
    }

    const res = await fetch(url, {
      method,
      headers,
      body: body !== undefined && body !== null ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    let json: Record<string, unknown> | undefined;
    try {
      if (text) json = JSON.parse(text);
    } catch {
      // ignore
    }

    if (res.ok) {
      return { ok: true, json: json || {}, error: "" };
    }

    let message = json && typeof json.message === "string" ? json.message : undefined;
    if (res.status === 401) {
      message = "Bosta rejected the API key (401). Check the key and the staging/production setting.";
    }
    return { ok: false, error: message || `Bosta returned ${res.status}.` };
  } catch (e: unknown) {
    return { ok: false, error: `Could not reach Bosta: ${e instanceof Error ? e.message : "Network error"}` };
  }
}

async function loadCities(key: string, staging: boolean): Promise<BostaCity[]> {
  const { ok, json } = await sendBostaRequest("GET", "/api/v2/cities", key, staging);
  if (!ok || !json) return [];
  let data = unwrap(json) as Record<string, unknown> | unknown[];
  if (data && !Array.isArray(data) && typeof data === "object" && Array.isArray((data as Record<string, unknown>).list)) {
    data = (data as Record<string, unknown>).list as unknown[];
  }
  if (!Array.isArray(data)) return [];

  const cities: BostaCity[] = [];
  for (const c of data) {
    if (!c || typeof c !== "object") continue;
    const city = c as Record<string, unknown>;
    const code = String(city.code || city.name || "");
    if (!code) continue;
    const names = [city.name, city.nameAr, city.alias]
      .filter((n): n is string => typeof n === "string" && n.trim().length > 0)
      .map(normalizeCityName);
    cities.push({ names, code });
  }
  return cities;
}

function findCity(cities: BostaCity[], governorate: string): string | null {
  const wanted = normalizeCityName(governorate);
  const arRaw = SHIPPING_ARABIC_NAMES[governorate.trim()];
  const arabic = arRaw ? normalizeCityName(arRaw) : null;
  const match = cities.find(
    (c) => c.names.includes(wanted) || (arabic !== null && c.names.includes(arabic))
  );
  return match?.code || null;
}

export async function testBostaConnection(
  apiKey?: string | null,
  useStaging?: boolean | null
): Promise<{ success: boolean; message: string }> {
  const settings = await getSiteSettings();
  const key = apiKey?.trim() ? apiKey.trim() : settings.BostaApiKey;
  if (!key) return { success: false, message: "Enter the Bosta API key first." };

  const { ok, error } = await sendBostaRequest("GET", "/api/v2/cities", key, useStaging ?? settings.BostaUseStaging);
  return ok ? { success: true, message: "Connected to Bosta successfully." } : { success: false, message: error };
}

export async function createBostaShipment(orderId: number): Promise<{ success: boolean; message: string }> {
  const settings = await getSiteSettings();
  if (!settings.BostaEnabled || !settings.BostaApiKey) {
    return { success: false, message: "Bosta is not enabled. Add the API key in Site Settings > Bosta." };
  }

  const orderRes = await query(`SELECT * FROM "Orders" WHERE "Id" = $1 AND "IsDeleted" = FALSE`, [orderId]);
  const order = orderRes.rows[0];
  if (!order) return { success: false, message: "Order not found." };
  if (order.BostaDeliveryId) return { success: false, message: "This order already has a Bosta shipment." };
  if (Number(order.Status) === OrderStatus.Cancelled || Number(order.Status) === OrderStatus.Delivered) {
    return { success: false, message: "Finished orders cannot be shipped." };
  }

  const itemsRes = await query(`SELECT * FROM "OrderItems" WHERE "OrderId" = $1`, [orderId]);
  const orderItems = itemsRes.rows;

  const cities = await loadCities(settings.BostaApiKey, settings.BostaUseStaging);
  const cityCode = order.State ? findCity(cities, String(order.State)) : null;
  if (!cityCode) {
    return { success: false, message: `Bosta does not serve or recognise the governorate "${order.State}".` };
  }

  const firstName = String(order.FirstName || "").trim() || "Customer";
  const lastName = String(order.LastName || "").trim() || "-";
  const itemsCount = Math.max(
    1,
    orderItems.reduce((acc, i) => acc + Number(i.Quantity || 0), 0)
  );
  let description = orderItems
    .map((i) => `${i.Quantity}x ${i.ProductName}${i.SizeName ? ` (${i.SizeName})` : ""}`)
    .join(", ");
  if (description.length > 250) description = description.slice(0, 250);

  const notes = [order.OrderNotes, `Order #${order.Id}`].filter((n) => n && String(n).trim()).join(" | ");

  const body = {
    type: SEND_TYPE,
    cod: Math.round(Number(order.TotalAmount) * 100) / 100,
    businessReference: String(order.Id),
    notes,
    allowToOpenPackage: settings.BostaAllowOpenPackage,
    receiver: {
      firstName,
      lastName,
      phone: normalizePhone(order.RequiredPhoneNumber),
      ...(order.Email ? { email: String(order.Email).trim() } : {}),
    },
    dropOffAddress: {
      city: cityCode,
      firstLine: order.RequiredAddress,
      ...(order.AddressLine2 ? { secondLine: String(order.AddressLine2).trim() } : {}),
    },
    specs: {
      packageType: "Parcel",
      packageDetails: { itemsCount, description },
    },
  };

  const { ok, json, error } = await sendBostaRequest(
    "POST",
    "/api/v2/deliveries?apiVersion=1",
    settings.BostaApiKey,
    settings.BostaUseStaging,
    body
  );
  if (!ok || !json) return { success: false, message: error };

  const data = (unwrap(json) || {}) as Record<string, unknown>;
  const id = data._id ? String(data._id) : null;
  const tracking = data.trackingNumber ? String(data.trackingNumber) : null;
  if (!id && !tracking) {
    return { success: false, message: "Bosta accepted the request but returned no tracking number." };
  }

  await query(
    `UPDATE "Orders"
     SET "BostaDeliveryId" = $1,
         "BostaTrackingNumber" = $2,
         "BostaStateName" = 'Pickup requested',
         "BostaStateCode" = 10,
         "BostaUpdatedAtUtc" = NOW()
     WHERE "Id" = $3`,
    [id, tracking, orderId]
  );

  return { success: true, message: `Bosta shipment created. Tracking number: ${tracking}` };
}

export async function terminateBostaShipment(orderId: number): Promise<{ success: boolean; message: string }> {
  const settings = await getSiteSettings();
  const orderRes = await query(`SELECT * FROM "Orders" WHERE "Id" = $1`, [orderId]);
  const order = orderRes.rows[0];
  if (!order || !order.BostaDeliveryId) return { success: false, message: "This order has no Bosta shipment." };
  if (!settings.BostaApiKey) return { success: false, message: "Bosta API key is missing." };

  const { ok, error } = await sendBostaRequest(
    "DELETE",
    `/api/v2/deliveries/business/${order.BostaDeliveryId}/terminate`,
    settings.BostaApiKey,
    settings.BostaUseStaging
  );
  if (!ok) return { success: false, message: error };

  await query(
    `UPDATE "Orders"
     SET "BostaStateName" = 'Terminated',
         "BostaStateCode" = 48,
         "BostaUpdatedAtUtc" = NOW(),
         "Status" = $1
     WHERE "Id" = $2`,
    [OrderStatus.Cancelled, orderId]
  );

  return { success: true, message: "Bosta shipment terminated and the order was cancelled." };
}

export async function tryAutoCreateBosta(
  orderId: number
): Promise<{ attempted: boolean; success: boolean; message: string }> {
  const settings = await getSiteSettings();
  if (!settings.BostaEnabled || !settings.BostaAutoCreate || !settings.BostaApiKey) {
    return { attempted: false, success: false, message: "" };
  }
  const orderRes = await query(`SELECT "BostaDeliveryId" FROM "Orders" WHERE "Id" = $1`, [orderId]);
  if (!orderRes.rows[0] || orderRes.rows[0].BostaDeliveryId) {
    return { attempted: false, success: false, message: "" };
  }
  const res = await createBostaShipment(orderId);
  return { attempted: true, success: res.success, message: res.message };
}

export async function isBostaWebhookAuthorized(providedSecret?: string | null): Promise<boolean> {
  const settings = await getSiteSettings();
  const expected = settings.BostaWebhookSecret;
  if (!expected || !providedSecret) return false;
  const h1 = crypto.createHash("sha256").update(expected).digest();
  const h2 = crypto.createHash("sha256").update(providedSecret.trim()).digest();
  return crypto.timingSafeEqual(h1, h2);
}

function mapState(code: number): OrderStatus | null {
  if ([21, 22, 23, 24, 30, 41].includes(code)) return OrderStatus.Shipped;
  if (code === 45) return OrderStatus.Delivered;
  if ([46, 48, 49].includes(code)) return OrderStatus.Cancelled;
  return null;
}

function describeState(code: number): string {
  const map: Record<number, string> = {
    10: "Pickup requested",
    11: "Waiting for route",
    20: "Route assigned",
    21: "Picked up from business",
    22: "Picking up from consignee",
    23: "Picked up from consignee",
    24: "Received at warehouse",
    30: "In transit between hubs",
    41: "Out for delivery",
    45: "Delivered",
    46: "Returned to business",
    47: "Exception",
    48: "Terminated",
    49: "Canceled",
    100: "Lost",
    101: "Damaged",
  };
  return map[code] || `State ${code}`;
}

export async function processBostaWebhook(
  payloadJson: string
): Promise<{ handled: boolean; order: Partial<Order> | null; statusChanged: boolean }> {
  let root: Record<string, unknown>;
  try {
    root = JSON.parse(payloadJson);
  } catch {
    return { handled: false, order: null, statusChanged: false };
  }
  if (!root || typeof root !== "object") return { handled: false, order: null, statusChanged: false };

  const deliveryId = root._id ? String(root._id) : root.id ? String(root.id) : null;
  const tracking = root.trackingNumber ? String(root.trackingNumber) : null;
  const reference = root.businessReference ? String(root.businessReference) : null;

  let code: number | null = null;
  let name: string | null = null;
  const st = root.state;
  if (typeof st === "number") code = st;
  else if (st && typeof st === "object") {
    const stObj = st as Record<string, unknown>;
    if (typeof stObj.code === "number") code = stObj.code;
    if (typeof stObj.value === "string") name = stObj.value;
  } else if (typeof st === "string") {
    name = st;
  }

  if (code === null) return { handled: false, order: null, statusChanged: false };

  let orderRow = null;
  if (deliveryId) {
    const r = await query(`SELECT * FROM "Orders" WHERE "BostaDeliveryId" = $1 LIMIT 1`, [deliveryId]);
    orderRow = r.rows[0];
  }
  if (!orderRow && tracking) {
    const r = await query(`SELECT * FROM "Orders" WHERE "BostaTrackingNumber" = $1 LIMIT 1`, [tracking]);
    orderRow = r.rows[0];
  }
  if (!orderRow && reference && /^\d+$/.test(reference)) {
    const r = await query(`SELECT * FROM "Orders" WHERE "Id" = $1 LIMIT 1`, [Number(reference)]);
    orderRow = r.rows[0];
  }

  if (!orderRow) return { handled: false, order: null, statusChanged: false };

  const target = mapState(code);
  let nextStatus = Number(orderRow.Status);
  let changed = false;
  if (
    target !== null &&
    nextStatus !== target &&
    nextStatus !== OrderStatus.Delivered &&
    nextStatus !== OrderStatus.Cancelled
  ) {
    nextStatus = target;
    changed = true;
  }

  const stateName = name || describeState(code);
  const exceptionReason =
    typeof root.exceptionReason === "string" ? root.exceptionReason : orderRow.BostaExceptionReason || null;

  await query(
    `UPDATE "Orders"
     SET "BostaStateCode" = $1,
         "BostaStateName" = $2,
         "BostaExceptionReason" = $3,
         "BostaUpdatedAtUtc" = NOW(),
         "BostaDeliveryId" = $4,
         "BostaTrackingNumber" = $5,
         "Status" = $6,
         "IsSeenByAdmin" = $7
     WHERE "Id" = $8`,
    [
      code,
      stateName,
      exceptionReason,
      orderRow.BostaDeliveryId || deliveryId,
      orderRow.BostaTrackingNumber || tracking,
      nextStatus,
      changed ? true : Boolean(orderRow.IsSeenByAdmin),
      orderRow.Id,
    ]
  );

  return {
    handled: true,
    order: { Id: orderRow.Id, Status: nextStatus as OrderStatus },
    statusChanged: changed,
  };
}

function extractPrice(data: unknown): number | null {
  if (!data || typeof data !== "object") return null;
  const obj = data as Record<string, unknown>;
  for (const key of ["priceAfterVat", "totalPrice", "price", "shippingFee", "total", "cost"]) {
    const val = obj[key];
    if (typeof val === "number") return val;
    if (typeof val === "string" && !isNaN(Number(val))) return Number(val);
    if (val && typeof val === "object") {
      const nested = extractPrice(val);
      if (nested !== null) return nested;
    }
  }
  return null;
}

export async function refreshBostaShippingRates(): Promise<{ success: boolean; message: string }> {
  const settings = await getSiteSettings();
  if (!settings.BostaApiKey) return { success: false, message: "Bosta API key is missing." };

  const cities = await loadCities(settings.BostaApiKey, settings.BostaUseStaging);
  if (cities.length === 0) return { success: false, message: "Could not load Bosta cities." };

  const pickupName = settings.BostaPickupGovernorate?.trim() || "Monufia";
  const pickup = findCity(cities, pickupName);
  if (!pickup) {
    return { success: false, message: `Pickup governorate "${pickupName}" was not found in Bosta cities.` };
  }

  const rates = await getShippingRates(true);
  let updated = 0;
  const failures: string[] = [];

  for (const rate of rates.filter((r) => !UNSERVED_GOVERNORATES.includes(r.Governorate))) {
    const drop = findCity(cities, rate.Governorate);
    if (!drop) {
      failures.push(`${rate.Governorate}: not served`);
      continue;
    }
    const path = `/api/v2/pricing/shipment/calculator?cod=0&dropOffCity=${encodeURIComponent(drop)}&pickupCity=${encodeURIComponent(pickup)}&size=Normal&type=SEND`;
    const { ok, json, error } = await sendBostaRequest("GET", path, settings.BostaApiKey, settings.BostaUseStaging);
    if (!ok || !json) {
      failures.push(`${rate.Governorate}: ${error}`);
      continue;
    }
    const price = extractPrice(unwrap(json));
    if (price === null || price <= 0) {
      failures.push(`${rate.Governorate}: no price in response`);
      continue;
    }
    const finalPrice = Math.ceil(price) + Math.max(0, Number(settings.BostaRateMarkup || 0));
    await query(`UPDATE "ShippingRates" SET "Price" = $1 WHERE "Id" = $2`, [finalPrice, rate.Id]);
    updated++;
  }

  const message =
    `Updated ${updated} governorate price(s).` +
    (failures.length > 0 ? ` Skipped ${failures.length}: ${failures.slice(0, 3).join("; ")}` : "");

  await saveSiteSettings({
    BostaRatesUpdatedAtUtc: new Date(),
    BostaRatesLastResult: message.slice(0, 480),
  });

  return { success: updated > 0, message };
}
