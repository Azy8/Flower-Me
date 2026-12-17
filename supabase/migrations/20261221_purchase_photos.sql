-- Photos on material purchases (receipt, the flowers bought…), up to 3 per purchase.
--
-- SECURITY: receipts are owner-only data, so they go to a PRIVATE bucket "receipts" (not the
-- public "media" bucket used by the storefront). Only the shop owner can upload, view or delete;
-- the app shows them through short-lived signed URLs (1 hour). File names are app-generated
-- (<uuid>.webp / .jpg), checked here and by valid_images() on the column.
-- Run once in the Supabase SQL editor, BEFORE deploying the app version that uses it.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 10485760, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "receipts: admin read" on storage.objects
  for select to authenticated
  using (bucket_id = 'receipts' and (select public.is_admin()));
create policy "receipts: admin upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'receipts' and (select public.is_admin()) and name ~ '^[0-9a-f-]{36}\.(webp|jpg)$');
create policy "receipts: admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'receipts' and (select public.is_admin()));

alter table public.purchases
  add column images text[] not null default '{}' check (public.valid_images(images, 3));
