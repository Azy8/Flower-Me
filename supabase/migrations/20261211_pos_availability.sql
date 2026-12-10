-- ============================================================================
-- flower-me: product availability badge + POS bills.
-- Run once in Supabase Dashboard → SQL Editor, AFTER 20261210_sales_costs.sql.
-- ============================================================================

-- ---------- "Made to order" / "Ready to deliver", shown to customers ----------
-- Separate from `tag` (bestseller, new…): a product can be both "bestseller" and "ready".
-- products is publicly readable (visible rows), which is intended: customers should see this.
create type public.product_availability as enum ('ORDER', 'READY');
alter table public.products add column availability public.product_availability; -- null = not shown

-- ---------- POS: lines saved together from one cart share a bill id ----------
alter table public.sales add column bill uuid;
create index sales_bill_idx on public.sales (bill);

-- Same totals as before, but "count" is now the number of bills (a cart of 3 items = 1 bill).
-- Older rows without a bill count as one bill each. CREATE OR REPLACE keeps the existing grants.
create or replace function public.sales_summary(p_from date, p_to date) returns json
language sql stable security invoker set search_path = '' as $$
  select json_build_object(
    'count',       (select count(distinct coalesce(bill::text, id::text)) from public.sales where sold_on between p_from and p_to),
    'qty',         (select coalesce(sum(qty), 0) from public.sales where sold_on between p_from and p_to),
    'revenue',     (select coalesce(sum(qty::bigint * unit_price), 0) from public.sales where sold_on between p_from and p_to),
    'cost',        (select coalesce(sum(qty::bigint * unit_cost), 0) from public.sales where sold_on between p_from and p_to),
    'noCost',      (select count(*) from public.sales where sold_on between p_from and p_to and unit_cost is null),
    'purchases',   (select coalesce(sum(total::bigint), 0) from public.purchases where bought_on between p_from and p_to));
$$;
