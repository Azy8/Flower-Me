-- Mixed bills (ອໍເດີ + ພ້ອມສົ່ງ in one cart) are delivered together.
--
-- A ພ້ອມສົ່ງ line of a bill that also has order lines now joins the delivery flow:
--   * it is inserted with prepared_at set (it is ready the moment it is sold), so it waits in
--     "ລໍຖ້າສົ່ງ" next to the bill's order lines;
--   * "ຢືນຢັນຈັດສົ່ງ" sets fulfilled_at on EVERY line of the bill at once (allowed only after all
--     order lines are prepared; the app enforces that).
-- A plain counter sale (no order line in the bill) keeps prepared_at and fulfilled_at null.
--
-- So "in the delivery flow" = is_order OR prepared_at is not null.
-- Run once in the Supabase SQL editor, BEFORE deploying the app version that uses it.

-- 1. Non-order lines may now carry the delivery timestamps.
alter table public.sales drop constraint sales_prepared_needs_order;
alter table public.sales drop constraint sales_fulfilled_needs_order;
-- Delivered implies prepared (true for every existing row: the 20261216 backfill copied fulfilled_at).
alter table public.sales add constraint sales_fulfilled_needs_prepared check (fulfilled_at is null or prepared_at is not null);

-- 2. Backfill: ພ້ອມສົ່ງ lines already sold in a mixed bill join that bill's delivery state.
--    Delivered bill (every order line fulfilled) → delivered at the same time; otherwise waiting.
update public.sales s
set prepared_at = coalesce(o.delivered, now()),
    fulfilled_at = o.delivered
from (
  select bill,
         case when bool_and(fulfilled_at is not null) then max(fulfilled_at) end as delivered
  from public.sales
  where is_order and bill is not null
  group by bill
) o
where s.bill = o.bill
  and not s.is_order
  and s.prepared_at is null;

-- 3. The open-orders index covers the new definition.
drop index if exists public.sales_pending_idx;
create index sales_pending_idx on public.sales (due_on, sold_on, id)
  where fulfilled_at is null and (is_order or prepared_at is not null);
