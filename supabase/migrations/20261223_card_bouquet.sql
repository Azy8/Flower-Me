-- Generated bouquet on a greeting card. In the admin, the owner picks a bouquet photo; the browser
-- models a NEW bouquet inspired by it (flower types + colours) and renders it as image layers.
-- Saved here:
--   bouquet     = one image file in the public "media" bucket holding all layers (a sprite sheet)
--   bouquet_def = where each layer goes + the order they appear (small JSON, made by the app)
-- When a customer opens the card, the bouquet assembles itself flower by flower, then the card shows.
-- Optional. Run once in the Supabase SQL editor, BEFORE deploying the app version that uses it.
-- Safe to run again (also fine if an earlier draft of this file was already run).

alter table public.cards add column if not exists bouquet text;
alter table public.cards add column if not exists bouquet_def jsonb;
alter table public.cards drop constraint if exists cards_bouquet_check;
alter table public.cards drop constraint if exists cards_bouquet_def_check;
alter table public.cards drop constraint if exists cards_bouquet_pair;
-- Cards saved with the earlier draft hold a plain photo (no layout): clear it, it can't be animated
-- any more. Only the bouquet field is cleared; the card's own photos are untouched.
update public.cards set bouquet = null where bouquet is not null and bouquet_def is null;
alter table public.cards
  add constraint cards_bouquet_check check (bouquet ~ '^[0-9a-f-]{36}\.(webp|png)$'),
  add constraint cards_bouquet_def_check check (
    bouquet_def is null or (jsonb_typeof(bouquet_def) = 'object' and pg_column_size(bouquet_def) < 65536)
  ),
  add constraint cards_bouquet_pair check ((bouquet is null) = (bouquet_def is null)); -- both or neither

-- The sprite sheet needs transparency: WebP where the browser can encode it, PNG otherwise (iPhone Safari).
update storage.buckets
   set allowed_mime_types = array_append(allowed_mime_types, 'image/png')
 where id = 'media' and not ('image/png' = any (allowed_mime_types));

drop policy if exists "media: admin upload" on storage.objects;
create policy "media: admin upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_admin()) and name ~ '^[0-9a-f-]{36}\.(webp|jpg|png|mp3|m4a)$');

-- Same function as in schema.sql, plus the bouquet. CREATE OR REPLACE keeps the existing grants
-- (anon + authenticated may execute it; it still only returns one enabled card by its secret token).
create or replace function public.get_card(p_token text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'title',      c.title,
    'message',    c.message,
    'caption',    c.caption,
    'date',       coalesce(c.event_date::timestamptz, c.created_at),
    'images',     c.images,
    'bouquet',    c.bouquet,
    'bouquetDef', c.bouquet_def,
    'song',       case when s.id is null then null else json_build_object(
                    'title', s.title, 'file', s.file,
                    'start', coalesce(c.song_start, s.start_sec),
                    'end',   coalesce(c.song_end, s.end_sec)) end,
    'shop',       (select json_build_object('name', sh.name, 'phone', sh.phone) from public.shop sh where sh.id = 1)
  )
  from public.cards c
  left join public.songs s on s.id = c.song_id
  where c.token = p_token and c.enabled and p_token ~ '^[A-Za-z0-9_-]{10,64}$';
$$;
