import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import {
  getCartItems,
  addToCart,
  updateCartItemQuantity,
  removeFromCart,
  validateAndGetCoupon,
} from "@/lib/services/cart-coupons";
import { trackVisitorAndPageView } from "@/lib/services/analytics-users";
import { PageViewType, getEffectivePrice, DiscountType } from "@/types";

async function getOrSetCartIdentifier(): Promise<string> {
  const session = await getSession();
  if (session?.userId) return session.userId;

  const cookieStore = await cookies();
  let guestId = cookieStore.get("GuestId")?.value;
  if (!guestId) {
    guestId = crypto.randomUUID();
    cookieStore.set("GuestId", guestId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return guestId;
}

export async function GET() {
  const cartId = await getOrSetCartIdentifier();
  const items = await getCartItems(cartId);
  const cookieStore = await cookies();
  const couponCode = cookieStore.get("AppliedCoupon")?.value || null;

  let discount = 0;
  let validCouponCode: string | null = null;

  const subtotal = items.reduce((sum, i) => sum + getEffectivePrice(i.Product) * i.Quantity, 0);

  if (couponCode) {
    const coupon = await validateAndGetCoupon(couponCode);
    if (coupon) {
      validCouponCode = coupon.Code;
      if (coupon.IsGlobal) {
        discount = coupon.Type === DiscountType.Percentage ? subtotal * (coupon.Value / 100) : coupon.Value;
      } else if (coupon.ProductId) {
        const eligible = items.filter((i) => i.ProductId === coupon.ProductId);
        if (eligible.length > 0) {
          const eligSum = eligible.reduce((s, i) => s + getEffectivePrice(i.Product) * i.Quantity, 0);
          discount =
            coupon.Type === DiscountType.Percentage
              ? eligSum * (coupon.Value / 100)
              : Math.min(coupon.Value, eligSum);
        }
      }
      if (discount > subtotal) discount = subtotal;
    }
  }

  return NextResponse.json({
    items,
    subtotal,
    couponCode: validCouponCode,
    discount,
    freeShipping: items.some((i) => i.Product.HasFreeShipping),
    totalCount: items.reduce((sum, i) => sum + i.Quantity, 0),
  });
}

export async function POST(req: NextRequest) {
  const cartId = await getOrSetCartIdentifier();
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "add");
  const cookieStore = await cookies();

  if (action === "add") {
    const productId = Number(body.productId);
    const quantity = Math.max(1, Number(body.quantity || 1));
    const productSizeId = body.productSizeId ? Number(body.productSizeId) : null;
    if (!productId || isNaN(productId)) {
      return NextResponse.json({ success: false, message: "Invalid product." }, { status: 400 });
    }
    await addToCart(cartId, productId, quantity, productSizeId, null);

    const visitorId = cookieStore.get("visitor_id")?.value || cartId;
    await trackVisitorAndPageView({
      visitorId,
      pageType: PageViewType.AddToCart,
      productId,
      referrer: req.headers.get("referer"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json({ success: true, message: "Item added to cart successfully!" });
  }

  if (action === "updateQty") {
    const itemId = Number(body.id);
    const delta = Number(body.change || 0);
    await updateCartItemQuantity(cartId, itemId, delta, true);
    return NextResponse.json({ success: true });
  }

  if (action === "remove") {
    const itemId = Number(body.id);
    await removeFromCart(itemId, cartId);
    return NextResponse.json({ success: true });
  }

  if (action === "applyCoupon") {
    const code = String(body.code || "").trim();
    if (!code) return NextResponse.json({ success: false, message: "Please enter a coupon code." });
    const coupon = await validateAndGetCoupon(code);
    if (!coupon) {
      return NextResponse.json({ success: false, message: "Invalid or expired coupon code." });
    }
    cookieStore.set("AppliedCoupon", coupon.Code, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60,
    });
    return NextResponse.json({ success: true, message: "Coupon applied successfully!" });
  }

  if (action === "removeCoupon") {
    cookieStore.delete("AppliedCoupon");
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ success: false, message: "Unknown cart action." }, { status: 400 });
}
