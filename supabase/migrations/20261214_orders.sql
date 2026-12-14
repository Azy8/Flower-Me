-- ============================================================================
-- flower-me: made-to-order queue for the POS.
-- Run once in Supabase Dashboard → SQL Editor, AFTER 20261211_pos_availability.sql.
--
-- A sale line marked "ອໍເດີ" in the cart is saved with is_order = true. It waits in the
-- "ອໍເດີ" tab of /sale until the owner taps "ສຳເລັດ" (fulfilled_at = that moment).
-- Revenue still counts on the sale date (money is taken when the order is placed).
-- Owner only: the existing RLS policy on public.sales already covers these columns.
-- ============================================================================

alter table public.sales add column is_order boolean not null default false;
alter table public.sales add column fulfilled_at timestamptz;
alter table public.sales add constraint sales_fulfilled_needs_order check (fulfilled_at is null or is_order);

-- The waiting queue is read on every admin page (notification badge): keep it cheap.
create index sales_pending_idx on public.sales (sold_on, id) where is_order and fulfilled_at is null;
