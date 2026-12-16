-- A product can carry several labels (ຂາຍດີ + ແນະນຳ …) instead of one.
--
-- New column products.tags (array of the existing product_tag enum), filled from the old single
-- `tag`. The old column is kept for now so the live site keeps working between running this file
-- and deploying the new app; the app no longer reads or writes it (drop it in a later cleanup).
-- Products are public-readable through the existing table grant + RLS policy, so no new grant.
-- Run once in the Supabase SQL editor, BEFORE deploying the app version that uses it.

alter table public.products
  add column tags public.product_tag[] not null default '{}'
  -- at most one of each label (4 labels exist)
  check (cardinality(tags) <= 4);

update public.products set tags = array[tag] where tag is not null;

comment on column public.products.tag is 'DEPRECATED: replaced by tags (20261219). Not used by the app.';
