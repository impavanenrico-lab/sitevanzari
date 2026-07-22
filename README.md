# Proiect Vanzari — magazin online (Next.js 14 + Supabase)

## Rulare locală
```bash
npm install
# completează .env.local cu datele din Supabase (Project Settings → API)
npm run dev
```
Rulează schema din `schema.sql` în Supabase → SQL Editor și creează bucket-ul `product-images` (public). Detalii în `docs/IMPLEMENTATION_PLAN.md`.

## Deploy pe Vercel — pașii

### 1. Pune codul pe GitHub
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
# creează un repo gol pe github.com (fără README), apoi:
git remote add origin https://github.com/UTILIZATOR/proiect-vanzari.git
git push -u origin main
```

### 2. Importă în Vercel
1. vercel.com → **Add New… → Project** → **Import** repo-ul.
2. Framework: **Next.js** (detectat automat).
3. **Environment Variables** — adaugă:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL` = domeniul Vercel (ex. `https://proiect-vanzari.vercel.app`)
4. **Deploy**.

### 3. După deploy
În Supabase → **Authentication → URL Configuration** adaugă domeniul de producție și `.../auth/callback`.

Mai multe: `docs/DEPLOY.md`, `docs/ARCHITECTURE.md`.
