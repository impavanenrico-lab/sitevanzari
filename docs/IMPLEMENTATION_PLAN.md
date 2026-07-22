# Implementation Plan — Step by Step

A checklist to go from zero to a running storefront + admin dashboard. Times are rough estimates for one developer.

---

## Step 0 — Prerequisites (5 min)
- Node.js 18.17+ (LTS recommended) and npm/pnpm.
- A free [Supabase](https://supabase.com) account.
- A [Vercel](https://vercel.com) account (for deploy, optional at first).

---

## Step 1 — Initialize the Next.js project (5 min)
```bash
npx create-next-app@latest my-shop \
  --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"
cd my-shop
```
Install runtime dependencies:
```bash
npm install @supabase/supabase-js @supabase/ssr zod
```

Drop the provided files into the structure shown in `ARCHITECTURE.md` (§ folder structure). Rename the flat filenames from this delivery to their real paths, e.g.:
- `lib_supabase_server.ts` → `src/lib/supabase/server.ts`
- `actions_products.ts` → `src/actions/products.ts`
- `components_admin_ProductForm.tsx` → `src/components/admin/ProductForm.tsx`
- `middleware.ts` → `src/middleware.ts`
- `app_login_page.tsx` → `src/app/login/page.tsx` … and so on.

---

## Step 2 — Create the Supabase project (5 min)
1. Supabase Dashboard → **New project**. Pick a name, a strong DB password, and a region close to your users.
2. Wait for provisioning (~2 min).
3. Go to **Project Settings → API** and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

## Step 3 — Wire up environment variables (2 min)
Copy `.env.example` to `.env.local` and fill in the values:
```bash
cp .env.example .env.local
```
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

---

## Step 4 — Create the database schema (5 min)
1. Supabase Dashboard → **SQL Editor** → **New query**.
2. Paste the entire contents of `schema.sql` and click **Run**.
   - This creates `profiles`, `categories`, `products`; the signup trigger; the `is_admin()` helper; full-text search; and all RLS policies.
3. Confirm under **Table Editor** that the three tables exist and RLS is enabled (shield icon).

---

## Step 5 — Set up the image storage bucket (3 min)
1. Dashboard → **Storage → New bucket**.
2. Name it exactly **`product-images`**. Toggle **Public bucket = ON** (so product photos are readable via CDN URL).
3. Click **Create**.
4. The storage RLS policies (public read, admin-only write) were already created by `schema.sql`. If you prefer to create the bucket via SQL instead, uncomment the `insert into storage.buckets ...` block at the top of the Storage section in `schema.sql`.

> Why public read + admin write: shoppers must load images without auth, but only admins may upload/replace/delete them. The `is_admin()` check in the storage policies enforces this at the database layer.

---

## Step 6 — Configure Auth redirect URLs (2 min)
Dashboard → **Authentication → URL Configuration**:
- **Site URL:** `http://localhost:3000` (add your production domain later).
- **Redirect URLs:** add `http://localhost:3000/auth/callback` (and the production equivalent).

For email/password only, you can also disable "Confirm email" under **Authentication → Providers → Email** during local development to skip the confirmation step.

---

## Step 7 — Run the app and create your admin (5 min)
```bash
npm run dev
```
1. Visit `http://localhost:3000/signup` and register with your email.
2. The DB trigger creates your `profiles` row with `role = 'customer'`.
3. Promote yourself to admin — Dashboard → **SQL Editor**:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
4. Log out and back in (so the session reflects the new role), then visit `http://localhost:3000/admin/products`. Non-admins are redirected to `/` by the middleware.

---

## Step 8 — Add your first product (2 min)
1. Go to `/admin/products/new`.
2. Fill in Title, Description, Price, Stock, choose an image, and submit.
3. The Server Action uploads the image to the `product-images` bucket, stores the public URL + path on the row, and redirects to the product list.

---

## Step 9 — Build out the storefront (ongoing)
With data flowing, add the customer-facing pages (each is a Server Component reading from Supabase):
- `app/(storefront)/page.tsx` — featured/newest products grid.
- `app/(storefront)/product/[slug]/page.tsx` — dynamic product page (image, description, price, add-to-cart).
- `app/(storefront)/category/[slug]/page.tsx` — filtered by category.
- Search — query the `products.search` tsvector column, e.g.
  ```ts
  supabase.from('products').select('*').textSearch('search', term, { type: 'websearch' })
  ```
- Cart — client-side state (Zustand/Context) now; promote to the `orders` tables at checkout.

---

## Step 10 — Deploy (10 min)
1. Push the repo to GitHub.
2. Vercel → **New Project** → import the repo.
3. Add the same env vars in Vercel **Project Settings → Environment Variables**, but set `NEXT_PUBLIC_SITE_URL` to your production URL.
4. Back in Supabase **Authentication → URL Configuration**, add the production domain and `https://yourdomain.com/auth/callback`.
5. Deploy. Supabase is already live — no separate backend deploy needed.

---

## Security checklist before going live
- [ ] RLS is **enabled** on every table (it is, via `schema.sql`) — never rely on UI checks alone.
- [ ] The **service role key** is never imported into client code or committed.
- [ ] Email confirmation re-enabled in production.
- [ ] Rate-limit auth Server Actions (e.g. Upstash) to slow brute force.
- [ ] Validate/limit image size & MIME type on upload (add checks in `uploadImage`).
- [ ] Set the `product-images` bucket file size limit in Storage settings.
