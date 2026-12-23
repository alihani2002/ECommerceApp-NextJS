import nodemailer from "nodemailer";
import { query } from "../db";
import { DiscountType, OrderStatus, getEffectivePrice } from "@/types";
import type { Order, OrderItem } from "@/types";
import { getCartItems, clearCart, validateAndGetCoupon } from "./cart-coupons";
import { getProductById } from "./catalog";
import { getSiteSettings } from "./settings";
import { sendTelegramOrderNotification } from "./telegram";

function toAbsoluteUrl(url: string | null | undefined, baseUrl: string): string {
  if (!url || !url.trim()) return "";
  const u = url.trim();
  if (/^https?:\/\//i.test(u)) return u;
  return `${baseUrl.replace(/\/$/, "")}${u.startsWith("/") ? u : "/" + u}`;
}

async function getShippingForState(state?: string | null): Promise<number> {
  if (!state || !state.trim()) return 0;
  const res = await query<{ Price: string | number }>(
    `SELECT "Price" FROM "ShippingRates" WHERE "Governorate" = $1 LIMIT 1`,
    [state.trim()]
  );
  return Number(res.rows[0]?.Price ?? 0);
}

async function sendAdminOrderEmail(order: Order, items: OrderItem[]): Promise<void> {
  const adminEmail = process.env.SMTP_ADMIN_EMAIL;
  const host = process.env.SMTP_SERVER;
  const user = process.env.SMTP_USERNAME;
  const pass = process.env.SMTP_PASSWORD;
  if (!adminEmail || !host || !user || !pass) return;

  try {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: false,
      auth: { user, pass },
    });

    const customerName = `${order.FirstName || ""} ${order.LastName || ""}`.trim() || "Guest";
    const rowsHtml = items
      .map(
        (i) =>
          `<tr><td style="padding:8px;border:1px solid #eee;">${i.ProductName}${
            i.SizeName ? ` (${i.SizeName})` : ""
          }</td><td style="padding:8px;border:1px solid #eee;text-align:center;">${
            i.Quantity
          }</td><td style="padding:8px;border:1px solid #eee;">${Math.round(i.Price)} L.E</td></tr>`
      )
      .join("");

    const html = `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5e7eb;border-radius:12px;padding:24px;">
        <h2 style="margin-top:0;">New Order Placed: #${order.Id}</h2>
        <p><strong>Customer:</strong> ${customerName}</p>
        <p><strong>Phone:</strong> ${order.RequiredPhoneNumber}</p>
        <p><strong>Address:</strong> ${order.RequiredAddress}${order.State ? `, ${order.State}` : ""}</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;">
          <thead>
            <tr style="background:#f9fafb;">
              <th style="padding:8px;border:1px solid #eee;text-align:left;">Product</th>
              <th style="padding:8px;border:1px solid #eee;">Qty</th>
              <th style="padding:8px;border:1px solid #eee;text-align:left;">Price</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <p style="font-size:18px;"><strong>Total: ${Math.round(order.TotalAmount)} L.E</strong></p>
      </div>
    `;

    await transporter.sendMail({
      from: `"${process.env.SMTP_SENDER_NAME || "Agha Clothes"}" <${process.env.SMTP_SENDER_EMAIL || adminEmail}>`,
      to: adminEmail,
      subject: `New Order Placed: #${order.Id}`,
      html,
    });
  } catch (err) {
    console.warn("Order email notification failed:", err);
  }
}

export async function createOrderFromCart(params: {
  cartIdentifier: string;
  userId?: string | null;
  address: string;
  phoneNumber: string;
  couponCode?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  orderNotes?: string | null;
  companyName?: string | null;
  country?: string | null;
  addressLine2?: string | null;
  state?: string | null;
  postZip?: string | null;
  originUrl?: string;
}): Promise<Order> {
  const cartItems = await getCartItems(params.cartIdentifier);
  if (cartItems.length === 0) {
    throw new Error("Cart is empty");
  }

  const hasFreeShipping = cartItems.some((c) => c.Product.HasFreeShipping);
  const orderShipping = hasFreeShipping ? 0 : await getShippingForState(params.state);

  let totalAmount = 0;
  for (const item of cartItems) {
    const unitPrice = getEffectivePrice(item.Product);
    totalAmount += unitPrice * item.Quantity;
  }

  let discount = 0;
  let couponId: number | null = null;
  if (params.couponCode) {
    const coupon = await validateAndGetCoupon(params.couponCode);
    if (coupon) {
      if (coupon.IsGlobal) {
        discount = coupon.Type === DiscountType.Percentage ? totalAmount * (coupon.Value / 100) : coupon.Value;
      } else if (coupon.ProductId) {
        const eligible = cartItems.filter((i) => i.ProductId === coupon.ProductId);
        if (eligible.length > 0) {
          const eligibleAmount = eligible.reduce((sum, i) => sum + getEffectivePrice(i.Product) * i.Quantity, 0);
          discount =
            coupon.Type === DiscountType.Percentage
              ? eligibleAmount * (coupon.Value / 100)
              : Math.min(coupon.Value, eligibleAmount);
        }
      }
      couponId = coupon.Id;
    }
  }

  if (discount > totalAmount) discount = totalAmount;
  const finalAmount = Math.max(0, totalAmount - discount) + orderShipping;

  const orderRes = await query<{ Id: number; OrderDate: Date }>(
    `INSERT INTO "Orders" (
      "UserId", "OrderDate", "TotalAmount", "CouponId", "DiscountAmount", "Status",
      "RequiredAddress", "RequiredPhoneNumber", "FirstName", "LastName", "Email", "OrderNotes",
      "CompanyName", "Country", "AddressLine2", "State", "PostZip", "IsSeenByAdmin", "IsDeleted"
    ) VALUES ($1, NOW(), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, FALSE, FALSE)
    RETURNING "Id", "OrderDate"`,
    [
      params.userId || null,
      finalAmount,
      couponId,
      discount,
      OrderStatus.Pending,
      params.address.trim(),
      params.phoneNumber.trim(),
      params.firstName?.trim() || null,
      params.lastName?.trim() || null,
      params.email?.trim() || null,
      params.orderNotes?.trim() || null,
      params.companyName?.trim() || null,
      params.country?.trim() || "Egypt",
      params.addressLine2?.trim() || null,
      params.state?.trim() || null,
      params.postZip?.trim() || null,
    ]
  );

  const orderId = Number(orderRes.rows[0].Id);
  const orderDate = orderRes.rows[0].OrderDate;

  let shippingAssigned = false;
  for (const item of cartItems) {
    const unitPrice = getEffectivePrice(item.Product);
    const itemShipping = shippingAssigned ? 0 : orderShipping;
    shippingAssigned = true;

    await query(
      `INSERT INTO "OrderItems" ("OrderId", "ProductId", "ProductName", "SizeName", "Price", "Quantity", "ShippingPrice")
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        orderId,
        item.ProductId,
        item.Product.Name,
        item.ProductSize?.SizeName || null,
        unitPrice,
        item.Quantity,
        itemShipping,
      ]
    );
  }

  await clearCart(params.cartIdentifier);

  const createdOrder = await getOrderById(orderId);
  if (!createdOrder) throw new Error("Failed to load created order");

  const settings = await getSiteSettings();
  const baseUrl = params.originUrl || settings.CanonicalDomain || "https://agha-eg.tryasp.net";
  const customerName = `${createdOrder.FirstName || ""} ${createdOrder.LastName || ""}`.trim() || "Guest";
  const addressParts = [
    createdOrder.RequiredAddress,
    createdOrder.AddressLine2,
    createdOrder.State ? `State: ${createdOrder.State}` : null,
    createdOrder.Country,
  ].filter(Boolean);

  let primaryPhotoUrl: string | null = null;
  let itemsText = "";
  for (const item of cartItems) {
    const imgUrl = toAbsoluteUrl(item.Product.Images[0]?.ImageUrl, baseUrl);
    if (!primaryPhotoUrl && imgUrl) primaryPhotoUrl = imgUrl;
    const unitPrice = getEffectivePrice(item.Product);
    const sizeStr = item.ProductSize ? ` (Size: ${item.ProductSize.SizeName})` : "";
    itemsText += `  • <b>${item.Product.Name}</b>${sizeStr}\n`;
    if (imgUrl) itemsText += `    🖼️ <a href="${imgUrl}">Product Image</a>\n`;
    itemsText += `    ${item.Quantity} x ${Math.round(unitPrice)} L.E = ${Math.round(unitPrice * item.Quantity)} L.E\n\n`;
    if (item.Product.Sku) itemsText += `    Master SKU: <code>${item.Product.Sku}</code>\n\n`;
  }

  const telegramMsg =
    `<b>🛍️ New Order #${orderId}</b>\n\n` +
    `<b>👤 Customer:</b> ${customerName}\n` +
    `<b>📞 Phone:</b> ${createdOrder.RequiredPhoneNumber}\n` +
    (createdOrder.Email ? `<b>✉️ Email:</b> ${createdOrder.Email}\n` : "") +
    `<b>📍 Address:</b> ${addressParts.join(", ")}\n` +
    (createdOrder.OrderNotes ? `<b>📝 Notes:</b> ${createdOrder.OrderNotes}\n` : "") +
    `<b>📅 Date:</b> ${new Date(orderDate).toISOString().slice(0, 16).replace("T", " ")}\n\n` +
    `<b>📦 Items:</b>\n${itemsText}` +
    (discount > 0 ? `<b>🏷️ Discount:</b> -${Math.round(discount)} L.E\n` : "") +
    `<b>💰 Total:</b> ${Math.round(createdOrder.TotalAmount)} L.E`;

  await Promise.allSettled([
    sendAdminOrderEmail(createdOrder, createdOrder.OrderItems),
    sendTelegramOrderNotification(primaryPhotoUrl, telegramMsg, orderId),
  ]);

  return createdOrder;
}

export async function previewProductCoupon(
  productId: number,
  couponCode?: string | null
): Promise<{ valid: boolean; discount: number }> {
  if (!couponCode?.trim()) return { valid: false, discount: 0 };
  const product = await getProductById(productId);
  if (!product) return { valid: false, discount: 0 };
  const coupon = await validateAndGetCoupon(couponCode);
  if (!coupon) return { valid: false, discount: 0 };
  if (!coupon.IsGlobal && coupon.ProductId !== productId) return { valid: false, discount: 0 };

  const unitPrice = getEffectivePrice(product);
  const rawDisc = coupon.Type === DiscountType.Percentage ? unitPrice * (coupon.Value / 100) : coupon.Value;
  return { valid: true, discount: Math.min(Math.max(0, rawDisc), unitPrice) };
}

export async function createOrderFromProduct(params: {
  userId?: string | null;
  productId: number;
  quantity?: number;
  sizeId?: number | null;
  address: string;
  phoneNumber: string;
  couponCode?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  orderNotes?: string | null;
  state?: string | null;
  country?: string | null;
  originUrl?: string;
}): Promise<Order> {
  const product = await getProductById(params.productId);
  if (!product) throw new Error("Product not found");

  const quantity = Math.max(1, params.quantity ?? 1);
  const size =
    (params.sizeId ? product.Sizes.find((s) => s.Id === params.sizeId) : null) || product.Sizes[0] || null;

  const unitPrice = Math.round(getEffectivePrice(product));
  const shipping = product.HasFreeShipping ? 0 : await getShippingForState(params.state);

  let couponId: number | null = null;
  let couponDiscount = 0;
  if (params.couponCode?.trim()) {
    const coupon = await validateAndGetCoupon(params.couponCode);
    if (coupon && (coupon.IsGlobal || coupon.ProductId === product.Id)) {
      const subtotal = unitPrice * quantity;
      const raw = coupon.Type === DiscountType.Percentage ? subtotal * (coupon.Value / 100) : coupon.Value;
      couponDiscount = Math.min(Math.max(0, raw), subtotal);
      couponId = coupon.Id;
    }
  }

  const totalAmount = Math.max(0, unitPrice * quantity - couponDiscount) + shipping;

  const orderRes = await query<{ Id: number; OrderDate: Date }>(
    `INSERT INTO "Orders" (
      "UserId", "OrderDate", "TotalAmount", "CouponId", "DiscountAmount", "Status",
      "RequiredAddress", "RequiredPhoneNumber", "FirstName", "LastName", "Email", "OrderNotes",
      "Country", "State", "IsSeenByAdmin", "IsDeleted"
    ) VALUES ($1, NOW(), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, FALSE, FALSE)
    RETURNING "Id", "OrderDate"`,
    [
      params.userId || null,
      totalAmount,
      couponId,
      couponDiscount,
      OrderStatus.Pending,
      params.address.trim(),
      params.phoneNumber.trim(),
      params.firstName?.trim() || null,
      params.lastName?.trim() || null,
      params.email?.trim() || null,
      params.orderNotes?.trim() || null,
      params.country?.trim() || "Egypt",
      params.state?.trim() || null,
    ]
  );

  const orderId = Number(orderRes.rows[0].Id);
  const orderDate = orderRes.rows[0].OrderDate;

  await query(
    `INSERT INTO "OrderItems" ("OrderId", "ProductId", "ProductName", "SizeName", "Price", "Quantity", "ShippingPrice")
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [orderId, product.Id, product.Name, size?.SizeName || null, unitPrice, quantity, shipping]
  );

  const createdOrder = await getOrderById(orderId);
  if (!createdOrder) throw new Error("Failed to load created order");

  const settings = await getSiteSettings();
  const baseUrl = params.originUrl || settings.CanonicalDomain || "https://agha-eg.tryasp.net";
  const customerName = `${createdOrder.FirstName || ""} ${createdOrder.LastName || ""}`.trim() || "Guest";
  const productImgUrl = toAbsoluteUrl(product.Images[0]?.ImageUrl, baseUrl);
  const sizeStr = size ? ` (Size: ${size.SizeName})` : "";

  let itemsText = `  • <b>${product.Name}</b>${sizeStr}\n`;
  if (productImgUrl) itemsText += `    🖼️ <a href="${productImgUrl}">Product Image</a>\n`;
  itemsText += `    ${quantity} x ${Math.round(unitPrice)} L.E = ${Math.round(unitPrice * quantity)} L.E\n\n`;
  if (product.Sku) itemsText += `    Master SKU: <code>${product.Sku}</code>\n\n`;

  const telegramMsg =
    `<b>🛍️ New Order #${orderId} (Buy Now)</b>\n\n` +
    `<b>👤 Customer:</b> ${customerName}\n` +
    `<b>📞 Phone:</b> ${createdOrder.RequiredPhoneNumber}\n` +
    `<b>📍 Address:</b> ${[createdOrder.RequiredAddress, createdOrder.State].filter(Boolean).join(", ")}\n` +
    (createdOrder.OrderNotes ? `<b>📝 Notes:</b> ${createdOrder.OrderNotes}\n` : "") +
    `<b>📅 Date:</b> ${new Date(orderDate).toISOString().slice(0, 16).replace("T", " ")}\n\n` +
    `<b>📦 Items:</b>\n${itemsText}` +
    `<b>💰 Total:</b> ${Math.round(createdOrder.TotalAmount)} L.E`;

  await Promise.allSettled([
    sendAdminOrderEmail(createdOrder, createdOrder.OrderItems),
    sendTelegramOrderNotification(productImgUrl || null, telegramMsg, orderId),
  ]);

  return createdOrder;
}

function hydrateOrders(orderRows: Record<string, any>[], itemRows: Record<string, any>[]): Order[] {
  const itemsByOrder = new Map<number, OrderItem[]>();
  for (const r of itemRows) {
    const oid = Number(r.OrderId);
    if (!itemsByOrder.has(oid)) itemsByOrder.set(oid, []);
    itemsByOrder.get(oid)!.push({
      Id: Number(r.Id),
      OrderId: oid,
      ProductId: Number(r.ProductId),
      ProductName: String(r.ProductName || ""),
      SizeName: r.SizeName ? String(r.SizeName) : null,
      Price: Number(r.Price ?? 0),
      Quantity: Number(r.Quantity ?? 1),
      ShippingPrice: Number(r.ShippingPrice ?? 0),
      WoodColorId: r.WoodColorId != null ? Number(r.WoodColorId) : null,
      WoodColorName: r.WoodColorName ? String(r.WoodColorName) : null,
    });
  }

  return orderRows.map((o) => {
    const id = Number(o.Id);
    return {
      Id: id,
      UserId: o.UserId ? String(o.UserId) : null,
      UserEmail: o.UserEmail ? String(o.UserEmail) : null,
      UserName: o.UserName ? String(o.UserName) : null,
      OrderDate: o.OrderDate,
      TotalAmount: Number(o.TotalAmount ?? 0),
      CouponId: o.CouponId != null ? Number(o.CouponId) : null,
      CouponCode: o.CouponCode ? String(o.CouponCode) : null,
      DiscountAmount: Number(o.DiscountAmount ?? 0),
      Status: Number(o.Status ?? 0) as OrderStatus,
      RequiredAddress: String(o.RequiredAddress || ""),
      RequiredPhoneNumber: String(o.RequiredPhoneNumber || ""),
      FirstName: o.FirstName ? String(o.FirstName) : null,
      LastName: o.LastName ? String(o.LastName) : null,
      CompanyName: o.CompanyName ? String(o.CompanyName) : null,
      Country: o.Country ? String(o.Country) : null,
      AddressLine2: o.AddressLine2 ? String(o.AddressLine2) : null,
      State: o.State ? String(o.State) : null,
      PostZip: o.PostZip ? String(o.PostZip) : null,
      Email: o.Email ? String(o.Email) : null,
      OrderNotes: o.OrderNotes ? String(o.OrderNotes) : null,
      IsSeenByAdmin: Boolean(o.IsSeenByAdmin),
      SeenAt: o.SeenAt || null,
      EstimatedDeliveryTime: o.EstimatedDeliveryTime || null,
      IsDeleted: Boolean(o.IsDeleted),
      BostaDeliveryId: o.BostaDeliveryId ? String(o.BostaDeliveryId) : null,
      BostaTrackingNumber: o.BostaTrackingNumber ? String(o.BostaTrackingNumber) : null,
      BostaStateCode: o.BostaStateCode != null ? Number(o.BostaStateCode) : null,
      BostaStateName: o.BostaStateName ? String(o.BostaStateName) : null,
      BostaExceptionReason: o.BostaExceptionReason ? String(o.BostaExceptionReason) : null,
      BostaUpdatedAtUtc: o.BostaUpdatedAtUtc || null,
      OrderItems: itemsByOrder.get(id) || [],
    };
  });
}

export async function getAllOrders(): Promise<Order[]> {
  const [ordRes, itemRes] = await Promise.all([
    query(`
      SELECT o.*, u."Email" AS "UserEmail", u."UserName" AS "UserName", c."Code" AS "CouponCode"
      FROM "Orders" o
      LEFT JOIN "AspNetUsers" u ON u."Id" = o."UserId"
      LEFT JOIN "Coupons" c ON c."Id" = o."CouponId"
      WHERE o."IsDeleted" = FALSE
      ORDER BY o."OrderDate" DESC, o."Id" DESC
    `),
    query(`
      SELECT oi.*
      FROM "OrderItems" oi
      INNER JOIN "Orders" o ON o."Id" = oi."OrderId"
      WHERE o."IsDeleted" = FALSE
    `),
  ]);

  return hydrateOrders(ordRes.rows, itemRes.rows);
}

export async function getOrderById(id: number): Promise<Order | null> {
  const [ordRes, itemRes] = await Promise.all([
    query(
      `SELECT o.*, u."Email" AS "UserEmail", u."UserName" AS "UserName", c."Code" AS "CouponCode"
       FROM "Orders" o
       LEFT JOIN "AspNetUsers" u ON u."Id" = o."UserId"
       LEFT JOIN "Coupons" c ON c."Id" = o."CouponId"
       WHERE o."Id" = $1 AND o."IsDeleted" = FALSE`,
      [id]
    ),
    query(`SELECT * FROM "OrderItems" WHERE "OrderId" = $1`, [id]),
  ]);
  if (ordRes.rows.length === 0) return null;
  return hydrateOrders(ordRes.rows, itemRes.rows)[0] || null;
}

export async function getUserOrders(userId: string): Promise<Order[]> {
  const [ordRes, itemRes] = await Promise.all([
    query(`SELECT * FROM "Orders" WHERE "UserId" = $1 AND "IsDeleted" = FALSE ORDER BY "OrderDate" DESC`, [userId]),
    query(
      `SELECT oi.*
       FROM "OrderItems" oi
       INNER JOIN "Orders" o ON o."Id" = oi."OrderId"
       WHERE o."UserId" = $1 AND o."IsDeleted" = FALSE`,
      [userId]
    ),
  ]);
  return hydrateOrders(ordRes.rows, itemRes.rows);
}

export async function updateOrderStatus(
  orderId: number,
  status: OrderStatus,
  estimatedDeliveryTime?: Date | null
): Promise<void> {
  await query(
    `UPDATE "Orders"
     SET "Status" = $1,
         "IsSeenByAdmin" = TRUE,
         "SeenAt" = COALESCE("SeenAt", NOW()),
         "EstimatedDeliveryTime" = COALESCE($2, "EstimatedDeliveryTime")
     WHERE "Id" = $3 AND "IsDeleted" = FALSE`,
    [status, estimatedDeliveryTime || null, orderId]
  );
}

export async function decideOrderActionFromTelegram(
  orderId: number,
  action: string
): Promise<{ changed: boolean; status: OrderStatus }> {
  const order = await getOrderById(orderId);
  if (!order) return { changed: false, status: OrderStatus.Cancelled };

  let target: OrderStatus;
  switch (action.toLowerCase()) {
    case "confirm":
      target = OrderStatus.Seen;
      break;
    case "ship":
      target = OrderStatus.Shipped;
      break;
    case "deliver":
      target = OrderStatus.Delivered;
      break;
    case "cancel":
      target = OrderStatus.Cancelled;
      break;
    default:
      return { changed: false, status: order.Status };
  }

  if (order.Status === target) {
    return { changed: false, status: order.Status };
  }
  await updateOrderStatus(orderId, target);
  return { changed: true, status: target };
}

export async function softDeleteOrder(orderId: number): Promise<void> {
  await query(`UPDATE "Orders" SET "IsDeleted" = TRUE WHERE "Id" = $1`, [orderId]);
}
