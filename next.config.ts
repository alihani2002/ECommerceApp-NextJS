import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["pg", "nodemailer"],
  async rewrites() {
    return [
      // Preserve legacy .NET PascalCase URLs for SEO, Meta Ads, Bosta & Telegram Webhooks
      { source: "/Shop", destination: "/shop" },
      { source: "/Shop/Index", destination: "/shop" },
      { source: "/Shop/Details/:id", destination: "/shop/:id" },
      { source: "/Cart", destination: "/cart" },
      { source: "/Cart/Index", destination: "/cart" },
      { source: "/Cart/Checkout", destination: "/cart/checkout" },
      { source: "/Cart/BuyNow", destination: "/cart/buy-now" },
      { source: "/Cart/OrderConfirmation/:id", destination: "/cart/order-confirmation/:id" },
      { source: "/Orders", destination: "/orders" },
      { source: "/Orders/Track", destination: "/orders/track" },
      { source: "/Orders/GuestTrack", destination: "/orders/guest" },
      { source: "/Home/Privacy", destination: "/privacy" },
      { source: "/Admin", destination: "/admin" },
      { source: "/Admin/:path*", destination: "/admin/:path*" },
      { source: "/Identity/Account/Login", destination: "/login" },
      { source: "/Identity/Account/Register", destination: "/register" },
    ];
  },
};

export default nextConfig;
