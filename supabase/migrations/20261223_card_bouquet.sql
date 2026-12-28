-- Bouquet photo on a greeting card: when the card is opened, the bouquet first "assembles itself"
-- from this photo (animation in the browser), then stays behind the envelope as the background.
-- Optional; stored like the other card photos (file name in the public "media" bucket).
-- Run once in the Supabase SQL editor, BEFORE deploying the app version that uses it.

alter table public.cards
  add column bouquet text check (bouquet ~ '^[0-9a-f-]{36}\.(webp|jpg)$');

-- Same function as in schema.sql, plus 'bouquet'. CREATE OR REPLACE keeps the existing grants
-- (anon + authenticated may execute it; it still only returns one enabled card by its secret token).
create or replace function public.get_card(p_token text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'title',   c.title,
    'message', c.message,
    'caption', c.caption,
    'date',    coalesce(c.event_date::timestamptz, c.created_at),
    'images',  c.images,
    'bouquet', c.bouquet,
    'song',    case when s.id is null then null else json_build_object(
                 'title', s.title, 'file', s.file,
                 'start', coalesce(c.song_start, s.start_sec),
                 'end',   coalesce(c.song_end, s.end_sec)) end,
    'shop',    (select json_build_object('name', sh.name, 'phone', sh.phone) from public.shop sh where sh.id = 1)
  )
  from public.cards c
  left join public.songs s on s.id = c.song_id
  where c.token = p_token and c.enabled and p_token ~ '^[A-Za-z0-9_-]{10,64}$';
$$;
