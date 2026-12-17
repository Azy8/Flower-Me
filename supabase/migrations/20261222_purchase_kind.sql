-- Type of each material purchase (flowers, wrapping, ribbon…), to filter and total by type.
-- Optional: older purchases stay null ("not set"). Fixed list, checked here and in the app.
-- Run once in the Supabase SQL editor, BEFORE deploying the app version that uses it.

alter table public.purchases
  add column kind text check (kind in ('FLOWER', 'WRAP', 'RIBBON', 'DECOR', 'TOOL', 'DELIVERY', 'OTHER'));

create index purchases_kind_idx on public.purchases (kind, bought_on desc);
