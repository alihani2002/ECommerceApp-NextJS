import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import { getSiteSettings } from "@/lib/services/settings";
import { getActiveOfferBanner } from "@/lib/services/catalog";
import { getSession } from "@/lib/auth";
import { StoreProvider } from "@/components/StoreProvider";
import { StorefrontShell } from "@/components/StorefrontShell";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const title = settings.BrandName || "Agha-Clothes.eg";
  const description = settings.Description || `Shop ${title} - Oversized T-shirts, Hoodies & Streetwear in Egypt.`;
  const favicon = settings.FaviconUrl || settings.LogoUrl || "/favicon.ico";

  return {
    title: {
      default: `${title} - Oversized T-shirts, Hoodies & Streetwear in Egypt`,
      template: `%s - ${title}`,
    },
    description,
    keywords: settings.MetaKeywords || `${title}, streetwear, hoodies, oversized t-shirts`,
    icons: {
      icon: favicon,
      apple: "/apple-touch-icon.png",
    },
    robots: settings.EnableSearchEngineIndexing
      ? { index: true, follow: true }
      : { index: false, follow: false },
    verification: {
      google: settings.GoogleVerificationCode || undefined,
      other: settings.BingVerificationCode ? { "msvalidate.01": settings.BingVerificationCode } : undefined,
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [settings, offer, session] = await Promise.all([
    getSiteSettings(),
    getActiveOfferBanner(),
    getSession(),
  ]);

  const origin = settings.CanonicalDomain?.replace(/\/$/, "") || "https://agha-eg.tryasp.net";
  const socialLinks = [settings.InstagramUrl, settings.FacebookUrl, settings.TikTokUrl, settings.XUrl].filter(
    Boolean
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        url: `${origin}/`,
        name: settings.BrandName,
        description: settings.Description || settings.Tagline || settings.BrandName,
        inLanguage: ["en-US", "ar-EG"],
      },
      {
        "@type": "ClothingStore",
        "@id": `${origin}/#organization`,
        name: settings.BrandName,
        url: `${origin}/`,
        currenciesAccepted: "EGP",
        paymentAccepted: "Cash on delivery",
        email: settings.ContactEmail,
        address: {
          "@type": "PostalAddress",
          addressLocality: settings.Address || "Al-Menofia",
          addressCountry: "EG",
        },
        sameAs: socialLinks,
      },
    ],
  };

  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Jost:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        <link rel="stylesheet" href="/assets/css/bootstrap.min.css" />
        <link
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css"
          rel="stylesheet"
        />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.10.5/font/bootstrap-icons.css"
        />
        <link rel="stylesheet" href="/assets/css/style.css" />
        <link rel="stylesheet" href="/css/site.css" />
        <link rel="stylesheet" href="/css/matrix-storefront.css" />
        <link rel="stylesheet" href="/css/pasora-theme.css" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {settings.MetaPixelEnabled && settings.MetaPixelId && (
          <Script id="meta-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', '${settings.MetaPixelId}');
            fbq('track', 'PageView');`}
          </Script>
        )}
      </head>
      <body>
        <StoreProvider>
          <StorefrontShell settings={settings} session={session} offer={offer}>
            {children}
          </StorefrontShell>
        </StoreProvider>
        <Script src="/assets/js/bootstrap.bundle.min.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
