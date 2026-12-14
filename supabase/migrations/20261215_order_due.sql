-- ============================================================================
-- flower-me: pickup / delivery date for made-to-order lines.
-- Run once in Supabase Dashboard → SQL Editor, AFTER 20261214_orders.sql.
--
-- The "ອໍເດີ" tab groups waiting orders by this date (today / tomorrow / later).
-- Older orders without it fall back to the sale date in the app.
-- ============================================================================

alter table public.sales add column due_on date;
alter table public.sales add constraint sales_due_needs_order check (due_on is null or is_order);

drop index if exists public.sales_pending_idx;
create index sales_pending_idx on public.sales (due_on, sold_on, id) where is_order and fulfilled_at is null;
