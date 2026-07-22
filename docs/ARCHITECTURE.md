# eMag-style E-commerce Platform — Architecture & Foundation

**Stack:** Next.js 14 (App Router) · TypeScript · TailwindCSS · Supabase (Postgres + Auth + Storage)
**Author's role:** Senior Full-Stack Web Developer
**Scope:** Foundational architecture and code to bootstrap a scalable, custom storefront + admin dashboard.

---

## 1. Tech Stack Recommendation

| Layer | Choice | Why for this use case |
|---|---|---|
| Framework | **Next.js 14 (App Router)** | Server Components + Server Actions let you render fast SEO-friendly product pages and handle mutations (add product, add to cart) without hand-writing a separate REST API. Ideal for a catalog-heavy store. |
| Language | **TypeScript** | Type safety across DB rows, forms, and API boundaries — critical as the schema grows (orders, reviews, variants). |
| Styling | **TailwindCSS** | Utility-first, responsive by default. Pairs well with `shadcn/ui` for prebuilt accessible components (buttons, dialogs, forms). |
| Database | **Supabase Postgres** | Relational model fits products ↔ categories ↔ orders far better than a NoSQL store. You get SQL, foreign keys, and full-text search out of the box. |
| Auth | **Supabase Auth** | Email/password + OAuth (Google, etc.), JWT sessions, and a `auth.users` table you extend with a `profiles` table. Role-based admin access via a `role` column + Row-Level Security. |
| File storage | **Supabase Storage** | S3-compatible buckets with CDN URLs and access policies. Product images upload directly from the admin form; public read, admin-only write. |
| Data access | **`@supabase/ssr`** | Official helper for App Router — creates cookie-aware clients for Server Components, Server Actions, Route Handlers, and middleware. |
| Validation | **Zod** | Validates form input on the server before it touches the DB. |
| Hosting | **Vercel** (frontend) + **Supabase Cloud** (backend) | Zero-config Next.js deploys; Supabase is fully managed. Both scale horizontally. |

### Why Supabase over Firebase / raw Node+Postgres
- **vs Firebase:** Product catalogs, carts, and orders are inherently relational (joins, aggregates, stock decrements in transactions). Postgres does this cleanly; Firestore forces denormalization and makes reporting painful.
- **vs Node + Postgres from scratch:** Supabase gives you Auth, Storage, RLS, and an auto-generated API on day one. You keep the same Postgres you'd have built manually, but skip weeks of boilerplate. If you outgrow it, the database is standard Postgres you can migrate anywhere.

---

## 2. System Architecture

```
                     ┌─────────────────────────────────────────┐
                     │              Next.js 14 (Vercel)         │
                     │                                          │
   Customer  ───────►│  /(storefront)   Server Components       │
                     │    - Home, /category, /product/[slug]    │
                     │    - Search, Cart (client state)         │
                     │                                          │
   Admin     ───────►│  /admin  (middleware-protected)          │
                     │    - Product CRUD (Server Actions)       │
                     │                                          │
                     │  middleware.ts  ← refreshes session,     │
                     │                    guards /admin         │
                     └───────────────┬──────────────────────────┘
                                     │  @supabase/ssr (cookie-aware)
                                     ▼
        ┌───────────────────────────────────────────────────────┐
        │                      Supabase Cloud                    │
        │                                                        │
        │   Auth (auth.users, JWT)                               │
        │   Postgres:  profiles · categories · products · orders │
        │              + Row-Level Security policies             │
        │   Storage:   product-images bucket (public read)       │
        └───────────────────────────────────────────────────────┘
```

**Request patterns**
- **Read (catalog):** Server Component calls Supabase directly → HTML streamed to browser. Cacheable, great for SEO.
- **Write (admin add product):** Form → Server Action → validate with Zod → upload image to Storage → insert row. RLS enforces admin-only.
- **Auth:** `middleware.ts` runs on every request to refresh the session cookie and redirect unauthenticated users away from `/admin`.

### Suggested folder structure
```
src/
  app/
    (storefront)/
      page.tsx                  # home
      category/[slug]/page.tsx
      product/[slug]/page.tsx
      cart/page.tsx
    admin/
      layout.tsx                # admin shell (double-checks role)
      products/
        page.tsx                # product list
        new/page.tsx            # create form
        [id]/edit/page.tsx      # edit form
    login/page.tsx
    signup/page.tsx
    auth/callback/route.ts      # OAuth/email confirm exchange
  actions/
    auth.ts                     # signup/login/logout server actions
    products.ts                 # product CRUD server actions
  lib/supabase/
    client.ts                   # browser client
    server.ts                   # server client (RSC/actions)
    middleware.ts               # session refresh helper
  components/
    admin/ProductForm.tsx
    storefront/ProductCard.tsx
  middleware.ts
  .env.local
```

---

## 3. Database Schema

See **`schema.sql`** for the full, runnable script (tables + RLS + triggers + storage policies). Summary:

### `profiles`  (extends `auth.users`)
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | FK → `auth.users.id`, on delete cascade |
| `email` | `text` | mirrored for convenience |
| `full_name` | `text` | |
| `role` | `text` | `'customer'` \| `'admin'`, default `'customer'` |
| `created_at` | `timestamptz` | default `now()` |

A trigger auto-creates a `profiles` row whenever a new `auth.users` record is inserted, so signup and profile stay in sync.

### `categories`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `name` | `text` | |
| `slug` | `text` UNIQUE | URL segment |
| `created_at` | `timestamptz` | |

### `products`
| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `title` | `text` NOT NULL | Product Title |
| `slug` | `text` UNIQUE | SEO URL |
| `description` | `text` | **manual text description** |
| `price` | `numeric(10,2)` NOT NULL | stored in major units (e.g. 199.99) |
| `stock` | `integer` NOT NULL default 0 | |
| `image_url` | `text` | public URL from Storage |
| `image_path` | `text` | storage path (for deletes/updates) |
| `category_id` | `uuid` | FK → `categories.id` |
| `is_active` | `boolean` default true | soft hide |
| `created_at` / `updated_at` | `timestamptz` | `updated_at` maintained by trigger |

> `orders` / `order_items` are stubbed in the schema file as a commented next step so you can grow into checkout without re-architecting.

### Row-Level Security (the important part)
- **`products` / `categories`:** anyone can `SELECT` active rows; only `role = 'admin'` can `INSERT/UPDATE/DELETE`.
- **`profiles`:** a user can read/update only their own row; admins can read all.
- **Storage `product-images`:** public read; insert/update/delete restricted to admins.

RLS means even if someone hits the auto-generated Supabase API directly, they cannot write products unless their JWT belongs to an admin. Security lives in the database, not just the UI.

---

## 4. Core Code Snippets

All foundational files are provided separately and ready to drop into the structure above:

- **`lib/supabase/client.ts`**, **`lib/supabase/server.ts`**, **`lib/supabase/middleware.ts`**, **`middleware.ts`** — the cookie-aware Supabase wiring and `/admin` guard.
- **`actions/auth.ts`** — signup, login, logout Server Actions (the User Authentication flow).
- **`app/login/page.tsx`** & **`app/signup/page.tsx`** — the auth UI.
- **`actions/products.ts`** — `createProduct` / `updateProduct` / `deleteProduct` Server Actions, including **image upload to Storage** and **manual description handling**.
- **`components/admin/ProductForm.tsx`** — the admin **Product Upload form** (Title, Description, Price, Stock, Image Upload).

The two headline snippets (auth flow and admin upload form) are also reproduced inline in section 6 of this document for quick reading.

---

## 5. Implementation Plan

See **`IMPLEMENTATION_PLAN.md`** for the full step-by-step (project init → Supabase project → env vars → run schema → create storage bucket → seed an admin → deploy).

---

## 6. Headline snippets (quick reference)

### 6a. User Authentication flow — `actions/auth.ts`
```ts
'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const CredentialsSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().min(1).optional(),
})

export async function signUp(_prev: unknown, formData: FormData) {
  const parsed = CredentialsSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    fullName: formData.get('fullName'),
  })
  if (!parsed.success) {
    return { error: parsed.error.errors[0].message }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName ?? '' },
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`,
    },
  })
  if (error) return { error: error.message }

  // profiles row is created automatically by the DB trigger.
  redirect('/login?checkEmail=1')
}

export async function login(_prev: unknown, formData: FormData) {
  const parsed = CredentialsSchema.omit({ fullName: true }).safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })
  if (!parsed.success) return { error: parsed.error.errors[0].message }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)
  if (error) return { error: error.message }

  revalidatePath('/', 'layout')
  redirect('/')
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/login')
}
```

### 6b. Admin Product Upload form — image upload + description
Server Action (`actions/products.ts`, abridged — full version in the file):
```ts
'use server'
import { z } from 'zod'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient, requireAdmin } from '@/lib/supabase/server'

const ProductSchema = z.object({
  title: z.string().min(2),
  description: z.string().min(1),          // manual text description
  price: z.coerce.number().positive(),
  stock: z.coerce.number().int().min(0),
  categoryId: z.string().uuid().optional(),
})

export async function createProduct(_prev: unknown, formData: FormData) {
  await requireAdmin()                     // throws/redirects if not admin
  const supabase = await createClient()

  const parsed = ProductSchema.safeParse({
    title: formData.get('title'),
    description: formData.get('description'),
    price: formData.get('price'),
    stock: formData.get('stock'),
    categoryId: formData.get('categoryId') || undefined,
  })
  if (!parsed.success) return { error: parsed.error.errors[0].message }

  // ---- Image upload to Supabase Storage ----
  const image = formData.get('image') as File | null
  let image_url: string | null = null
  let image_path: string | null = null

  if (image && image.size > 0) {
    const ext = image.name.split('.').pop()
    image_path = `products/${crypto.randomUUID()}.${ext}`
    const { error: uploadError } = await supabase
      .storage.from('product-images')
      .upload(image_path, image, { cacheControl: '3600', upsert: false })
    if (uploadError) return { error: uploadError.message }

    image_url = supabase.storage
      .from('product-images')
      .getPublicUrl(image_path).data.publicUrl
  }

  const slug = parsed.data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const { error } = await supabase.from('products').insert({
    title: parsed.data.title,
    description: parsed.data.description,
    price: parsed.data.price,
    stock: parsed.data.stock,
    category_id: parsed.data.categoryId ?? null,
    slug,
    image_url,
    image_path,
  })
  if (error) return { error: error.message }

  revalidatePath('/admin/products')
  redirect('/admin/products')
}
```

The matching form UI is in **`components/admin/ProductForm.tsx`** — a responsive Tailwind form with fields for Title, Description (textarea), Price, Stock, and an `<input type="file">` image picker with live preview, wired to the action above via `useFormState`/`useFormStatus`.

---

## 7. Scalability & next steps
- **Search:** add a Postgres `tsvector` column + GIN index on `products(title, description)` for full-text search; expose via an RPC.
- **Cart & checkout:** promote the commented `orders`/`order_items` tables; integrate Stripe for payments.
- **Images:** add `product_images` child table for multiple photos per product; use Supabase image transformations for thumbnails.
- **Caching:** tag product reads with `revalidateTag` so admin edits bust the cache instantly.
- **Observability:** Vercel Analytics + Supabase logs; add rate limiting on auth actions.
