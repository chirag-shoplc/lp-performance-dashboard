-- LP Performance Dashboard — Supabase schema
-- Run this once in the Supabase SQL editor (Project > SQL Editor > New query).

create extension if not exists pgcrypto;

create table if not exists public.landing_pages (
  id uuid primary key default gen_random_uuid(),
  campaign_name text,
  ad_set_name text,
  product text,
  theme text,
  url text not null,
  status text not null default 'active' check (status in ('active', 'inactive', 'aborted')),
  account text,
  manager text,
  promo_code text,
  lp_code text,
  template_type text check (template_type in ('page', 'product')),
  template_name text,
  source text not null default 'manual' check (source in ('sheet', 'manual')),
  sheet_row_key text unique,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists landing_pages_status_idx on public.landing_pages (status);
create index if not exists landing_pages_product_idx on public.landing_pages (product);
create index if not exists landing_pages_campaign_idx on public.landing_pages (campaign_name);

create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  landing_page_id uuid not null references public.landing_pages (id) on delete cascade,
  device text not null check (device in ('mobile', 'desktop')),
  performance_score int,
  structure_score int,
  grade text,
  lcp_ms numeric,
  cls numeric,
  tbt_ms numeric,
  fcp_ms numeric,
  speed_index_ms numeric,
  ttfb_ms numeric,
  raw jsonb,
  ran_at timestamptz not null default now(),
  ran_by uuid references auth.users (id)
);

create index if not exists scores_landing_page_idx on public.scores (landing_page_id, device, ran_at desc);

-- Keep updated_at current on edits.
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists landing_pages_set_updated_at on public.landing_pages;
create trigger landing_pages_set_updated_at
  before update on public.landing_pages
  for each row execute function public.set_updated_at();

-- Row Level Security: this is an internal team tool — any signed-in user
-- (added by you in Supabase Auth) can read/write everything.
alter table public.landing_pages enable row level security;
alter table public.scores enable row level security;

drop policy if exists "authenticated full access" on public.landing_pages;
create policy "authenticated full access" on public.landing_pages
  for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

drop policy if exists "authenticated full access" on public.scores;
create policy "authenticated full access" on public.scores
  for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- Convenience view: each page with its most recent mobile/desktop score.
create or replace view public.landing_pages_with_latest_scores as
select
  lp.*,
  m.performance_score as mobile_performance_score,
  m.structure_score as mobile_structure_score,
  m.grade as mobile_grade,
  m.ran_at as mobile_ran_at,
  d.performance_score as desktop_performance_score,
  d.structure_score as desktop_structure_score,
  d.grade as desktop_grade,
  d.ran_at as desktop_ran_at
from public.landing_pages lp
left join lateral (
  select * from public.scores s
  where s.landing_page_id = lp.id and s.device = 'mobile'
  order by s.ran_at desc limit 1
) m on true
left join lateral (
  select * from public.scores s
  where s.landing_page_id = lp.id and s.device = 'desktop'
  order by s.ran_at desc limit 1
) d on true;
