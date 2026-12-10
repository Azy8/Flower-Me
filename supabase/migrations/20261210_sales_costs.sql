-- ============================================================================
-- flower-me: sales log + cost tracking (owner only).
-- Run this file once in Supabase Dashboard → SQL Editor:
--   * existing database: run only this file;
--   * fresh install: run supabase/schema.sql first, then this file.
--
-- Security: none of these tables are readable by visitors (anon). Costs and sales are business
-- data, so they live in separate tables instead of columns on the public `products` table.
-- ============================================================================

-- Today in Laos (the database runs in UTC; a sale at 06:00 local time must count for "today").
create function public.lao_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Vientiane')::date;
$$;

-- ---------- Cost price per product (entered by the owner, one row per product) ----------
create table public.product_costs (
  product_id bigint primary key references public.products (id) on delete cascade,
  cost       int not null check (cost between 0 and 2000000000), -- kip
  updated_at timestamptz not null default now()
);
create trigger product_costs_touch before update on public.product_costs for each row execute function public.touch_updated_at();

-- ---------- Material purchases (history only, no stock) ----------
create table public.purchases (
  id         bigint generated always as identity primary key,
  bought_on  date not null default public.lao_today(),
  item       text not null check (char_length(item) between 1 and 120),
  qty        numeric(12, 2) not null check (qty > 0 and qty <= 1000000),
  unit       text check (char_length(unit) <= 20),
  total      int not null check (total between 0 and 2000000000), -- kip paid for the whole quantity
  note       text check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);
create index purchases_date_idx on public.purchases (bought_on desc, id desc);

-- ---------- Sales log ----------
-- item / unit_price / unit_cost are copied at the time of sale, so later price or cost changes
-- (or deleting the product) never rewrite past sales.
create table public.sales (
  id         bigint generated always as identity primary key,
  sold_on    date not null default public.lao_today(),
  product_id bigint references public.products (id) on delete set null,
  item       text not null check (char_length(item) between 1 and 120),
  qty        int not null check (qty between 1 and 10000),
  unit_price int not null check (unit_price between 0 and 2000000000),
  unit_cost  int check (unit_cost between 0 and 2000000000), -- null = cost not known
  note       text check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);
create index sales_date_idx on public.sales (sold_on desc, id desc);
create index sales_product_idx on public.sales (product_id);

-- ---------- Row Level Security: owner only ----------
alter table public.product_costs enable row level security;
alter table public.purchases     enable row level security;
alter table public.sales         enable row level security;

create policy "product_costs: admin only" on public.product_costs
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "purchases: admin only" on public.purchases
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "sales: admin only" on public.sales
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Supabase's default privileges give anon/authenticated ALL on new tables (incl. TRUNCATE, which
-- RLS does not cover). Revoke everything, then grant only what the app uses; RLS limits it to the owner.
revoke all on public.product_costs, public.purchases, public.sales from anon, authenticated;
grant select, insert, update, delete on public.product_costs, public.purchases, public.sales to authenticated;

-- ---------- Totals for a date range (inclusive). Runs as the caller, so RLS applies. ----------
create function public.sales_summary(p_from date, p_to date) returns json
language sql stable security invoker set search_path = '' as $$
  select json_build_object(
    'count',       (select count(*) from public.sales where sold_on between p_from and p_to),
    'qty',         (select coalesce(sum(qty), 0) from public.sales where sold_on between p_from and p_to),
    'revenue',     (select coalesce(sum(qty::bigint * unit_price), 0) from public.sales where sold_on between p_from and p_to),
    'cost',        (select coalesce(sum(qty::bigint * unit_cost), 0) from public.sales where sold_on between p_from and p_to),
    'noCost',      (select count(*) from public.sales where sold_on between p_from and p_to and unit_cost is null),
    'purchases',   (select coalesce(sum(total::bigint), 0) from public.purchases where bought_on between p_from and p_to));
$$;

revoke execute on function public.sales_summary(date, date) from public, anon;
revoke execute on function public.lao_today() from public, anon;
grant execute on function public.sales_summary(date, date) to authenticated;
grant execute on function public.lao_today() to authenticated;
