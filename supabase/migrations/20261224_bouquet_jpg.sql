-- Smaller bouquet files on every device: browsers that can't make WebP (iPhone Safari) now save the
-- bouquet as a JPEG with its transparency stored inside (instead of a large PNG).
-- Run once in the Supabase SQL editor, BEFORE deploying the app version that uses it. Safe to run again.

alter table public.cards drop constraint if exists cards_bouquet_check;
alter table public.cards
  add constraint cards_bouquet_check check (bouquet ~ '^[0-9a-f-]{36}\.(webp|jpg|png)$');
