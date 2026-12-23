import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import {
  createOrderFromCart,
  createOrderFromProduct,
  previewProductCoupon,
  getOrderById,
} from "@/lib/services/orders";
import { trackVisitorAndPageView } from "@/lib/services/analytics-users";
import { PageViewType, OrderStatusLabels } from "@/types";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "checkoutCart");
  const cookieStore = await cookies();
  const session = await getSession();

  if (action === "previewBuyNowCoupon") {
    const productId = Number(body.productId);
    const code = String(body.code || "").trim();
    if (!code) {
      return NextResponse.json({ success: false, message: "Please enter a discount code." });
    }
    const { valid, discount } = await previewProductCoupon(productId, code);
    return valid
      ? NextResponse.json({ success: true, discount, message: "Coupon applied successfully." })
      : NextResponse.json({
          success: false,
          message: "Invalid discount code or does not apply to this product.",
        });
  }

  if (action === "track") {
    const orderNumber = Number(body.orderNumber);
    const phone = String(body.phoneNumber || "").replace(/\D/g, "");
    if (!orderNumber || !phone) {
      return NextResponse.json(
        { success: false, message: "Please enter both your order number and phone number." },
        { status: 400 }
      );
    }
    const order = await getOrderById(orderNumber);
    const orderPhone = (order?.RequiredPhoneNumber || "").replace(/\D/g, "");
    if (!order || !orderPhone || phone !== orderPhone) {
      return NextResponse.json(
        {
          success: false,
          message: "We could not find an order with those details. Check your order number and phone number.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      result: {
        orderNumber: order.Id,
        orderDate: order.OrderDate,
        status: OrderStatusLabels[order.Status] || "Pending",
        estimatedDeliveryTime: order.EstimatedDeliveryTime,
        customerName: [order.FirstName, order.LastName].filter(Boolean).join(" ") || "Guest customer",
        email: order.Email,
        phoneNumber: order.RequiredPhoneNumber,
        shippingAddress: [order.RequiredAddress, order.AddressLine2, order.State, order.PostZip, order.Country]
          .filter(Boolean)
          .join(", "),
        orderNotes: order.OrderNotes,
        totalAmount: order.TotalAmount,
        discountAmount: order.DiscountAmount,
        bostaTrackingNumber: order.BostaTrackingNumber,
        bostaStateName: order.BostaStateName,
        items: order.OrderItems,
      },
    });
  }

  const address = String(body.address || "").trim();
  const phoneNumber = String(body.phoneNumber || "").trim();
  if (!address || !phoneNumber) {
    return NextResponse.json(
      { success: false, message: "Address and Phone Number are required." },
      { status: 400 }
    );
  }

  try {
    let order;
    if (action === "buyNow") {
      order = await createOrderFromProduct({
        userId: session?.userId || null,
        productId: Number(body.productId),
        quantity: Number(body.quantity || 1),
        sizeId: body.sizeId ? Number(body.sizeId) : null,
        address,
        phoneNumber,
        couponCode: body.couponCode || null,
        firstName: body.firstName || null,
        lastName: body.lastName || null,
        email: body.email || null,
        orderNotes: body.orderNotes || null,
        state: body.state || null,
        country: body.country || "Egypt",
        originUrl: req.nextUrl.origin,
      });
    } else {
      const cartIdentifier = session?.userId || cookieStore.get("GuestId")?.value || "";
      const couponCode = body.couponCode || cookieStore.get("AppliedCoupon")?.value || null;
      order = await createOrderFromCart({
        cartIdentifier,
        userId: session?.userId || null,
        address,
        phoneNumber,
        couponCode,
        firstName: body.firstName || null,
        lastName: body.lastName || null,
        email: body.email || null,
        orderNotes: body.orderNotes || null,
        state: body.state || null,
        country: body.country || "Egypt",
        originUrl: req.nextUrl.origin,
      });
      cookieStore.delete("AppliedCoupon");
    }

    const visitorId = cookieStore.get("visitor_id")?.value || session?.userId || "guest";
    await trackVisitorAndPageView({
      visitorId,
      pageType: PageViewType.OrderPlaced,
      referrer: req.headers.get("referer"),
      userAgent: req.headers.get("user-agent"),
    });

    return NextResponse.json({ success: true, orderId: order.Id });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Failed to create order." },
      { status: 400 }
    );
  }
}
