-- =============================================================================
-- eMag-style E-commerce — Database Schema (Supabase Postgres)
-- Run in Supabase Dashboard → SQL Editor, or via the Supabase CLI migrations.
-- Safe to re-run: uses IF NOT EXISTS / CREATE OR REPLACE / DROP POLICY IF EXISTS.
-- =============================================================================

-- Needed for gen_random_uuid()
create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. PROFILES  (extends auth.users with app data + role)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text,
  full_name  text,
  role       text not null default 'customer'
             check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

-- Auto-create a profile row whenever a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper: is the current JWT an admin? Used by RLS policies below.
create or replace function public.is_admin()
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- -----------------------------------------------------------------------------
-- 2. CATEGORIES
-- -----------------------------------------------------------------------------
create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  slug       text not null unique,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. PRODUCTS
-- -----------------------------------------------------------------------------
create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  slug        text not null unique,
  description text,                                   -- manual text description
  price       numeric(10,2) not null check (price >= 0),
  stock       integer not null default 0 check (stock >= 0),
  image_url   text,                                   -- public CDN url
  image_path  text,                                   -- storage path (for update/delete)
  category_id uuid references public.categories (id) on delete set null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists products_category_idx on public.products (category_id);
create index if not exists products_active_idx   on public.products (is_active);

-- Full-text search over title + description (optional but recommended).
alter table public.products
  add column if not exists search tsvector
  generated always as (
    to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(description,''))
  ) stored;
create index if not exists products_search_idx on public.products using gin (search);

-- Maintain updated_at on every UPDATE.
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 4. ROW-LEVEL SECURITY
-- =============================================================================
alter table public.profiles   enable row level security;
alter table public.categories enable row level security;
alter table public.products   enable row level security;

-- ---- profiles -----------------------------------------------------------------
drop policy if exists "profiles: self read"   on public.profiles;
drop policy if exists "profiles: admin read"  on public.profiles;
drop policy if exists "profiles: self update" on public.profiles;

create policy "profiles: self read"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles: admin read"
  on public.profiles for select
  using (public.is_admin());

create policy "profiles: self update"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ---- categories ---------------------------------------------------------------
drop policy if exists "categories: public read"  on public.categories;
drop policy if exists "categories: admin write"  on public.categories;

create policy "categories: public read"
  on public.categories for select
  using (true);

create policy "categories: admin write"
  on public.categories for all
  using (public.is_admin())
  with check (public.is_admin());

-- ---- products -----------------------------------------------------------------
drop policy if exists "products: public read active" on public.products;
drop policy if exists "products: admin read all"     on public.products;
drop policy if exists "products: admin write"        on public.products;

-- Customers see only active products.
create policy "products: public read active"
  on public.products for select
  using (is_active = true);

-- Admins see everything (incl. inactive).
create policy "products: admin read all"
  on public.products for select
  using (public.is_admin());

-- Only admins can create/update/delete.
create policy "products: admin write"
  on public.products for all
  using (public.is_admin())
  with check (public.is_admin());

-- =============================================================================
-- 5. STORAGE  (product-images bucket)
--   Create the bucket first (Dashboard → Storage → New bucket → "product-images",
--   Public = ON), OR uncomment the insert below.
-- =============================================================================
-- insert into storage.buckets (id, name, public)
-- values ('product-images', 'product-images', true)
-- on conflict (id) do nothing;

drop policy if exists "product-images: public read"  on storage.objects;
drop policy if exists "product-images: admin insert" on storage.objects;
drop policy if exists "product-images: admin update" on storage.objects;
drop policy if exists "product-images: admin delete" on storage.objects;

create policy "product-images: public read"
  on storage.objects for select
  using (bucket_id = 'product-images');

create policy "product-images: admin insert"
  on storage.objects for insert
  with check (bucket_id = 'product-images' and public.is_admin());

create policy "product-images: admin update"
  on storage.objects for update
  using (bucket_id = 'product-images' and public.is_admin());

create policy "product-images: admin delete"
  on storage.objects for delete
  using (bucket_id = 'product-images' and public.is_admin());

-- =============================================================================
-- 6. NEXT STEP (checkout) — stubs, uncomment when you build the cart
-- =============================================================================
-- create table public.orders (
--   id          uuid primary key default gen_random_uuid(),
--   user_id     uuid references public.profiles(id) on delete set null,
--   status      text not null default 'pending'
--               check (status in ('pending','paid','shipped','cancelled')),
--   total       numeric(10,2) not null default 0,
--   created_at  timestamptz not null default now()
-- );
-- create table public.order_items (
--   id          uuid primary key default gen_random_uuid(),
--   order_id    uuid references public.orders(id) on delete cascade,
--   product_id  uuid references public.products(id) on delete restrict,
--   quantity    integer not null check (quantity > 0),
--   unit_price  numeric(10,2) not null
-- );

-- =============================================================================
-- 7. Promote a user to admin (run AFTER they have signed up once)
-- =============================================================================
-- update public.profiles set role = 'admin' where email = 'you@example.com';
