-- Run this once in the Supabase SQL editor (SQL Editor > New query > paste > Run).

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  external_id text not null unique,            -- the Whop payment id, so repeated events never create duplicates
  occurred_at timestamptz not null,
  amount numeric(12,2) not null check (amount >= 0),            -- gross amount charged, USD
  refunded_amount numeric(12,2) not null default 0 check (refunded_amount >= 0),
  fees numeric(12,2) not null default 0 check (fees >= 0),      -- platform and processing fees
  status text not null check (status in
    ('succeeded', 'refunded', 'partially_refunded', 'failed', 'pending', 'canceled')),
  campaign text,                               -- utm_campaign passed through checkout, null if unknown
  product text,
  source text not null default 'whop',
  created_at timestamptz not null default now()
);

create index if not exists payments_occurred_at_idx on public.payments (occurred_at);
create index if not exists payments_campaign_idx on public.payments (campaign);

create table if not exists public.ad_spend (
  id uuid primary key default gen_random_uuid(),
  spend_date date not null,
  platform text not null,                      -- meta, google, tiktok, youtube, ...
  campaign text not null,                      -- must match payments.campaign
  spend numeric(12,2) not null check (spend >= 0),
  created_at timestamptz not null default now(),
  unique (spend_date, platform, campaign)
);

create index if not exists ad_spend_date_idx on public.ad_spend (spend_date);

-- Lock both tables. The app reads and writes with the service role key on the server,
-- which bypasses row level security. With no policies, the public anon key can see nothing.
alter table public.payments enable row level security;
alter table public.ad_spend enable row level security;
