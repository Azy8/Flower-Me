-- Morning Telegram reminder: "bills to deliver today".
--
-- A GitHub Action (.github/workflows/daily-orders-telegram.yml) calls due_today_digest() every
-- morning with the PUBLIC publishable key + a long random secret, then sends the result to Telegram.
--
-- SECURITY (least privilege):
--   * the sales table stays owner-only; this function returns ONLY a small summary of open bills
--     due today or earlier (bill no., customer note, items, total, stage);
--   * it answers only when the caller passes the secret. The database keeps just its SHA-256 hash
--     in a table nobody can read through the API (RLS on, no policy, all grants revoked);
--   * no service_role / secret key is needed anywhere.
--
-- Run once in the Supabase SQL editor. The LAST statement prints the secret ONE time:
-- copy it into the GitHub secret DIGEST_SECRET. Running the file again makes a new secret
-- (the old one stops working).

create table if not exists public.digest_secret (
  id         smallint primary key default 1 check (id = 1), -- a single row
  hash       text not null,
  created_at timestamptz not null default now()
);
alter table public.digest_secret enable row level security;
revoke all on public.digest_secret from public, anon, authenticated;

create or replace function public.due_today_digest(p_secret text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  ok boolean;
begin
  select exists (
    select 1 from public.digest_secret
    where hash = encode(sha256(convert_to(coalesce(p_secret, ''), 'UTF8')), 'hex')
  ) into ok;
  if not ok then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return (
    select coalesce(jsonb_agg(b order by b->>'due', (b->>'bill')::bigint), '[]'::jsonb)
    from (
      select jsonb_build_object(
        'bill', s.bill_no,
        'due', coalesce(max(s.due_on), min(s.sold_on)),
        'due_text', to_char(coalesce(max(s.due_on), min(s.sold_on)), 'DD/MM/YYYY'),
        'overdue', coalesce(max(s.due_on), min(s.sold_on)) < public.lao_today(),
        'customer', max(s.note),
        'items', string_agg(s.item || ' ×' || s.qty, ', ' order by s.id),
        -- "1.800.000 ₭" (formatted here, so the workflow needs no number formatting)
        'total', replace(to_char(sum(s.qty * s.unit_price), 'FM999,999,999,990'), ',', '.') || ' ₭',
        -- still has order lines to make → "prepare", else everything is ready → "waiting"
        'stage', case when bool_or(s.is_order and s.prepared_at is null) then 'prepare' else 'waiting' end
      ) as b
      from public.sales s
      -- open bills in the delivery flow (same rule as the app's "ອໍເດີ" tab)
      where s.fulfilled_at is null and (s.is_order or s.prepared_at is not null)
      group by s.bill_no
      having coalesce(max(s.due_on), min(s.sold_on)) <= public.lao_today()
    ) t
  );
end;
$$;

revoke execute on function public.due_today_digest(text) from public;
grant execute on function public.due_today_digest(text) to anon;

-- New secret: 64 hex characters (two random UUIDs, ~244 random bits). Only its hash is stored.
with s as (select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as secret),
saved as (
  insert into public.digest_secret (id, hash)
  select 1, encode(sha256(convert_to(secret, 'UTF8')), 'hex') from s
  on conflict (id) do update set hash = excluded.hash, created_at = now()
)
select secret as "DIGEST_SECRET (copy into GitHub, shown only now)" from s;
