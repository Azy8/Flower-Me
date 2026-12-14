-- ============================================================================
-- flower-me: order stages (prepare → wait for delivery → done) + readable bill numbers.
-- Run once in Supabase Dashboard → SQL Editor, AFTER 20261215_order_due.sql.
--
-- Order line stage:
--   prepared_at null, fulfilled_at null  → ຈັດກຽມ (being prepared)
--   prepared_at set,  fulfilled_at null  → ລໍຖ້າ   (ready, waiting for pickup / delivery)
--   fulfilled_at set                     → ສຳເລັດ  (delivered)
-- ============================================================================

-- ---------- Stage: prepared ----------
alter table public.sales add column prepared_at timestamptz;
alter table public.sales add constraint sales_prepared_needs_order check (prepared_at is null or is_order);
-- Orders already finished were obviously prepared.
update public.sales set prepared_at = fulfilled_at where fulfilled_at is not null;

-- ---------- Bill number: #1, #2, … shared by every line of one cart ----------
alter table public.sales add column bill_no bigint;
-- Existing rows: number = smallest line id of the bill (unique per bill, keeps the old order).
update public.sales s
set bill_no = m.no
from (select id, min(id) over (partition by coalesce(bill::text, id::text)) as no from public.sales) m
where m.id = s.id;

create sequence public.sales_bill_no_seq owned by public.sales.bill_no;
-- New numbers continue after every number used so far.
select setval('public.sales_bill_no_seq', coalesce((select max(bill_no) from public.sales), 0) + 1, false);
alter table public.sales alter column bill_no set default nextval('public.sales_bill_no_seq');
alter table public.sales alter column bill_no set not null;
create index sales_bill_no_idx on public.sales (bill_no);

-- The app takes one number per cart, then inserts every line with it.
-- Owner only: anyone else gets null (and the insert is refused by RLS anyway).
create function public.next_bill_no() returns bigint
language sql volatile security definer set search_path = '' as $$
  select case when public.is_admin() then nextval('public.sales_bill_no_seq') end;
$$;
revoke execute on function public.next_bill_no() from public, anon;
grant execute on function public.next_bill_no() to authenticated;
-- The column default (single inserts) uses the sequence as the caller.
grant usage on sequence public.sales_bill_no_seq to authenticated;
