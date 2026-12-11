-- Run this SQL in your Supabase project's SQL Editor to create the license_keys table.

create table if not exists public.license_keys (
  id bigint generated always as identity primary key,
  license_key text not null unique,
  status text not null default 'available' check (status in ('available', 'sold')),
  order_id text,
  customer_email text,
  assigned_at timestamptz,
  created_at timestamptz not null default now()
);

-- Fast FIFO lookup for available keys ordered by id ascending
create index if not exists idx_license_keys_status_id
  on public.license_keys (status, id asc);

-- Fast idempotency lookup by Shopify order_id
create index if not exists idx_license_keys_order_id
  on public.license_keys (order_id)
  where order_id is not null;

-- Lock down direct public client access; server routes use SUPABASE_SERVICE_ROLE_KEY
alter table public.license_keys enable row level security;
