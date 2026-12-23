# Agha Clothes E-Commerce (Next.js + TypeScript + PostgreSQL)

Full-stack E-Commerce platform converted from ASP.NET Core MVC to **Next.js (App Router, TypeScript, Tailwind CSS + Bootstrap 5)** with **PostgreSQL**, ready for 1-click serverless deployment on **Vercel** or **Cloudflare Pages / Workers**.

## Features Included
- **Storefront & Bilingual UI (EN / AR)**: Dynamic hero banner (carousel/video/static), product catalog, category & search filtering, product zoom gallery, height/weight fit-guide calculator, cart drawer, checkout, buy-now flow, and order tracking.
- **Admin Control Center (`/admin`)**: Sales KPIs, Chart.js analytics, traffic & checkout funnel tracking, product & size manager, categories, discount coupons, customer management, and full site settings.
- **Courier & Notification Integrations**:
  - **Bosta Shipping**: Test connection, auto/manual shipment creation, shipment termination, live governorate rate sync, and `/bosta/webhook` status listener.
  - **Telegram Bot**: Instant order notifications with product photos and interactive inline buttons (`Confirm`, `Ship`, `Deliver`, `Cancel`) via `/telegram/webhook`.
  - **Meta Commerce & SEO**: Live `/meta/catalog.json` product feed, Meta Pixel events, dynamic `/sitemap.xml`, `/robots.txt`, `/llms.txt`, Google Search Console & Bing verification.
- **Serverless Image Uploads**: Supports **Supabase Storage** (when `NEXT_PUBLIC_SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` are set) or automatic fallback to PostgreSQL binary storage served via `/api/media/[id]`.

## Environment Variables (Vercel / Cloudflare)

Add these environment variables in your Vercel or Cloudflare project settings:

```env
PG_HOST=db90241.public.databaseasp.net
PG_PORT=5432
PG_DATABASE=db90241
PG_USER=db90241
PG_PASSWORD=YOUR_DB_PASSWORD
PG_SSL_MODE=prefer
JWT_SECRET=choose-a-strong-secret-key
```

*(Optional)* For Supabase Storage image hosting:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
SUPABASE_STORAGE_BUCKET=uploads
```

## Local Development

```bash
npm install
npm run db:init
npm run dev
```

- **Default Admin Login**: `admin@gmail.com` / `P@ssword123`
