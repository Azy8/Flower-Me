# flower-me: single-shop flower website (Supabase + Firebase Hosting)

Same storefront, themes, admin, greeting cards (QR) and song library as `flowerStore`, but for **one shop** and with **no server of our own**:

```
browser ──► Firebase Hosting (static HTML/JS from `next build` → out/)
   │
   └──────► Supabase: Auth (owner login) · Postgres + RLS (data) · Storage bucket "media" (images, songs)
```

| Page | URL |
|---|---|
| Shop | `/` |
| Product | `/p?id=5` |
| Greeting card (QR) | `/c?t=<token>` |
| Admin | `/admin` (login at `/login`) |
| POS + sales log (owner) | `/sale` |
| Material costs (owner) | `/admin/costs` |

## Setup

1. **Supabase project:** in the **SQL Editor**, run [supabase/schema.sql](supabase/schema.sql) once. It creates the tables, RLS rules, functions and the `media` storage bucket.
   - Then run [supabase/migrations/20261210_sales_costs.sql](supabase/migrations/20261210_sales_costs.sql) once. It adds the owner-only sales log, material purchases and product cost prices. An existing database needs only this file.
   - Then run [supabase/migrations/20261211_pos_availability.sql](supabase/migrations/20261211_pos_availability.sql) once (ອໍເດີ / ພ້ອມສົ່ງ badge, POS bills). ⚠️ Run it **before** deploying this code: the storefront reads the new `availability` column.
   - Then run [supabase/migrations/20261214_orders.sql](supabase/migrations/20261214_orders.sql) once (ອໍເດີ queue on `/sale`). Run it before deploying: checkout saves the new `is_order` column.
   - Then run [supabase/migrations/20261215_order_due.sql](supabase/migrations/20261215_order_due.sql) once (pickup date for orders). Run it before deploying.
   - Then run [supabase/migrations/20261216_order_stages.sql](supabase/migrations/20261216_order_stages.sql) once (order stages + bill numbers). Run it before deploying.
   - Then run [supabase/migrations/20261217_mixed_bill_delivery.sql](supabase/migrations/20261217_mixed_bill_delivery.sql) once (ready lines of a mixed bill are delivered with its order lines). Run it before deploying.
   - Then run [supabase/migrations/20261218_due_all_bills.sql](supabase/migrations/20261218_due_all_bills.sql) once (every bill can have a delivery date). Run it before deploying.
   - Then run [supabase/migrations/20261219_product_tags.sql](supabase/migrations/20261219_product_tags.sql) once (several labels per product). Run it before deploying.
   - Then run [supabase/migrations/20261220_daily_digest.sql](supabase/migrations/20261220_daily_digest.sql) once (9:00 Telegram reminder of bills due today; it prints the DIGEST_SECRET for GitHub once). See .github/workflows/daily-orders-telegram.yml for the other secrets.
   - Then run [supabase/migrations/20261221_purchase_photos.sql](supabase/migrations/20261221_purchase_photos.sql) once (photos on purchases, private bucket). Run it before deploying.
   - Then run [supabase/migrations/20261222_purchase_kind.sql](supabase/migrations/20261222_purchase_kind.sql) once (purchase type). Run it before deploying.
   - Then run [supabase/migrations/20261223_card_bouquet.sql](supabase/migrations/20261223_card_bouquet.sql) once (generated bouquet that assembles itself when a card opens; also allows PNG uploads). Run it before deploying.
   - Then run [supabase/migrations/20261224_bouquet_jpg.sql](supabase/migrations/20261224_bouquet_jpg.sql) once (smaller bouquet files on iPhone). Run it before deploying.
2. **Owner account:**
   - In **Authentication → Users → Add user**, add an email and password, and tick *Auto Confirm User*.
   - Then run this in the SQL Editor:
     ```sql
     insert into public.admins (user_id) select id from auth.users where email = 'owner@example.com';
     ```
3. **Auth settings:**
   - **Authentication → Sign In / Providers:** turn **off** "Allow new users to sign up". Only the owner should have an account.
   - Set the minimum password length to **10**.
   - **Authentication → URL Configuration:** set Site URL to your site, and add `http://localhost:3000/reset-password` and `https://<your-site>/reset-password` to Redirect URLs. The forgot-password email uses these.
4. **Local run:**
   ```bash
   cp .env.example .env.local    # NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
   yarn install
   yarn dev                      # http://localhost:3000 and /admin
   ```
5. **Deploy to Firebase Hosting (free Spark plan):**
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add            # pick your Firebase project
   yarn build                    # writes out/
   firebase deploy --only hosting
   ```
   Re-run `yarn build` + `firebase deploy` after code changes. Shop data changes (products, cards…) need no redeploy.

## Security notes (OWASP)

- **Keys:** the browser only has the **publishable (anon)** key, which is public by design. ⚠️ Never put the secret / `service_role` key in this project: every `NEXT_PUBLIC_` value is visible to everyone.
- **Access control lives in the database (RLS):**
  - Visitors can read the shop, its categories and *visible* products.
  - A card can only be opened by its secret 32-character token, through `get_card()`. Visitors cannot list cards or songs.
  - Only users listed in `public.admins` can write anything, including uploads.
  - The rules were tested locally (plain PostgreSQL with stubbed Supabase schemas) for visitor, non-owner and owner roles.
- **Validation:** CHECK constraints re-validate everything the forms check:
  - lengths
  - `https://`-only Messenger links
  - Google-Maps-only map links
  - TikTok and phone formats
  - app-generated file names only, so no paths
- **Uploads:**
  - Images are decoded and re-encoded in the browser (resized to 1600 px, EXIF/GPS removed). Audio is checked by its magic bytes.
  - The bucket limits files to 15 MB and image/webp, image/jpeg, audio/mpeg and audio/mp4.
  - ⚠️ With no server, these checks run in the browser. That is acceptable only because uploading requires the owner's login.
- **Headers:** `firebase.json` sets nosniff, frame-deny, referrer and HSTS headers. Card pages are `noindex` with `no-referrer`.
- ⚠️ **Differences from the server version:**
  - Product pages get their title in the browser, so link previews in chat apps show the shop's default title.
  - Images removed from a product while editing are not deleted from storage. Deleting a whole product or card does delete its files.
