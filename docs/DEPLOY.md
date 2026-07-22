# Deploy — ghid rapid

Ai două variante. **Vercel** e recomandată (zero config, se potrivește cu Supabase).

---

## Fișierele incluse
| Fișier | Rol | Unde îl pui |
|---|---|---|
| `vercel.json` | Config build + security headers pentru Vercel | rădăcina proiectului |
| `deploy.yml` | GitHub Actions: lint + typecheck + build + deploy pe Vercel | `.github/workflows/deploy.yml` |
| `Dockerfile` | Imagine standalone pentru self-host (VPS, Fly.io, Render, etc.) | rădăcina proiectului |
| `.dockerignore` | Exclude fișiere din imaginea Docker | rădăcina proiectului |

---

## Varianta A — Vercel (recomandat)

### A1. Cel mai simplu (fără CI)
1. Urcă repo-ul pe GitHub.
2. Vercel → **New Project** → importă repo-ul.
3. **Environment Variables** (Production + Preview):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL` = domeniul de producție (ex. `https://shop.ro`)
4. **Deploy**. Gata — Supabase e deja live, nu deployezi separat backend-ul.
5. În Supabase → **Authentication → URL Configuration** adaugă domeniul de producție și `https://domeniul-tau.ro/auth/callback`.

> Cu `vercel.json` prezent, Vercel folosește automat build-ul Next.js și adaugă header-ele de securitate. Regiunea e setată `fra1` (Frankfurt) — schimb-o dacă vrei alta.

### A2. Cu GitHub Actions (deploy automat pe `main`)
Folosește `deploy.yml`. Adaugă în GitHub → **Settings → Secrets and variables → Actions**:
- `VERCEL_TOKEN` (din Vercel → Account Settings → Tokens)
- `VERCEL_ORG_ID` și `VERCEL_PROJECT_ID` (din fișierul `.vercel/project.json` după ce rulezi `vercel link` local)
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`

La fiecare push pe `main`: rulează lint + `tsc --noEmit` + build, apoi deploy în producție.

---

## Varianta B — Docker (self-host)

**Pas obligatoriu:** activează output-ul standalone în `next.config.js`:
```js
/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co' }, // imaginile din Storage
    ],
  },
}
module.exports = nextConfig
```

Build & run:
```bash
docker build \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="https://xxxx.supabase.co" \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJhbGci..." \
  --build-arg NEXT_PUBLIC_SITE_URL="https://shop.ro" \
  -t my-shop .

docker run -p 3000:3000 my-shop
```

> Atenție: variabilele `NEXT_PUBLIC_*` sunt „inlined" la build, deci trebuie date ca `--build-arg` (nu doar la runtime). Cheia `service_role` NU se pune niciodată aici — rămâne doar pe server, pentru scripturi privilegiate.

---

## Checklist înainte de producție
- [ ] Env vars setate în platforma de deploy (nu în cod).
- [ ] `NEXT_PUBLIC_SITE_URL` = domeniul real.
- [ ] Redirect URL-urile din Supabase Auth includ domeniul de producție + `/auth/callback`.
- [ ] Confirmarea pe email reactivată în producție.
- [ ] `service_role key` nu apare nicăieri în client / repo.
- [ ] RLS activ pe toate tabelele (deja setat prin `schema.sql`).
