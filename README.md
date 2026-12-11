# Automation Shopify — Windows License Key Dispenser

Lightweight Next.js (App Router, TypeScript) backend API and admin dashboard designed for Vercel that automatically dispenses digital Windows 10 Pro OEM license keys from Supabase and delivers them via Resend when a Shopify `orders/paid` webhook fires.

## Features

- **`POST /api/webhooks/shopify`**
  - Verifies Shopify's `X-Shopify-Hmac-Sha256` signature against the raw request body using `crypto.createHmac('sha256', ...)` and `crypto.timingSafeEqual` (returns `401` if invalid).
  - Scans `line_items` for titles containing `"Windows 10 Pro OEM License"` (case-insensitive) and sums total `quantity`.
  - **Idempotency protection**: checks `license_keys.order_id` first and returns `200 OK` immediately if the order was already fulfilled.
  - Fetches the exact `quantity` of `status = 'available'` rows ordered by `id` ascending and marks them `status = 'sold'` with `order_id`, `customer_email`, and `assigned_at`.
  - Sends a formatted HTML (plus plain-text fallback) delivery email via Resend containing the order number (`order.name`), assigned license key(s), and Windows 10/11 activation steps.
- **`GET /` Admin Dashboard**
  - Protected by `ADMIN_PASSWORD` (supports both the login form with HTTP-only session cookie and `?password=...` query check).
  - Shows remaining available keys, sold keys, search filtering, and bulk key insertion (one key per line with automatic deduplication).

## Setup

### 1. Create the Supabase Table

Run the SQL in [`supabase/schema.sql`](./supabase/schema.sql) inside your Supabase project's **SQL Editor**.

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

| Variable | Description |
| --- | --- |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-side only) |
| `RESEND_API_KEY` | Resend API key |
| `FROM_EMAIL` | Verified sender address in Resend (e.g. `Licenses <licenses@yourdomain.com>`) |
| `SHOPIFY_WEBHOOK_SECRET` | Webhook signing secret from Shopify Admin |
| `ADMIN_PASSWORD` | Password protecting the admin dashboard on `/` |

### 3. Configure Shopify Webhook

In **Shopify Admin -> Settings -> Notifications -> Webhooks**:

- **Event**: `Order payment` (`orders/paid`)
- **Format**: `JSON`
- **URL**: `https://<your-vercel-domain>/api/webhooks/shopify`

Copy the webhook signing secret shown at the bottom of Shopify's Webhooks section into `SHOPIFY_WEBHOOK_SECRET`.

### 4. Run Locally & Deploy to Vercel

```bash
npm install
npm run dev
```

Push the project to GitHub and import it in Vercel, adding the 6 environment variables from `.env.example` under **Project Settings -> Environment Variables**.

## Scripts

- `npm run dev` — Start local development server
- `npm run typecheck` — Run TypeScript type checking
- `npm run test` — Run unit tests for HMAC verification, line-item parsing, email rendering, and auth
- `npm run build` — Build for production (Vercel)
