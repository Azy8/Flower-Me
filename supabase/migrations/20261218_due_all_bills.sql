-- Every bill can have a pickup / delivery date, not only bills with order lines.
-- (Since 20261217 every bill waits in "ລໍຖ້າສົ່ງ"; ready-only bills now get a date too.)
-- In the app the date is optional: left empty, it is the day of the sale's checkout ("today").
-- Run once in the Supabase SQL editor, BEFORE deploying the app version that uses it.

alter table public.sales drop constraint sales_due_needs_order;
