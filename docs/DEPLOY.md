# Deploy Lux (Vercel + Supabase)

Your app is already wired for this: Prisma uses `DATABASE_URL` (pooled) + `DIRECT_URL` (migrations). Local login fails when `.env` still points at `localhost:5440` and Docker is not running.

## 1. Create the Supabase database

1. Open [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**.
2. Pick a region, set a strong database password, wait until the project is ready.
3. Click **Connect** (or **Project Settings → Database**).
4. Copy **two** Postgres URLs:

| Env var | Mode | Port | Notes |
|---|---|---|---|
| `DATABASE_URL` | Transaction pooler | **6543** | Append `?pgbouncer=true&connection_limit=5&pool_timeout=20` |
| `DIRECT_URL` | Session pooler or direct | **5432** | Used by `prisma db push` / migrate |

Typical shapes (password URL-encoded if it has special characters):

```env
DATABASE_URL="postgresql://postgres.PROJECT_REF:PASSWORD@aws-0-REGION.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5&pool_timeout=20"
DIRECT_URL="postgresql://postgres.PROJECT_REF:PASSWORD@aws-0-REGION.pooler.supabase.com:5432/postgres"
```

Older projects may still show `db.PROJECT_REF.supabase.co:5432` for direct — that also works for `DIRECT_URL` with `?sslmode=require`.

## 2. Point local `.env` at Supabase

Copy from `.env.example`, then replace the DB URLs and set a strong secret:

```bash
copy .env.example .env
```

```env
AUTH_SECRET="paste-a-long-random-string"
APP_URL="http://localhost:3000"
DATABASE_URL="…"
DIRECT_URL="…"
```

Apply schema (and optional demo seed):

```bash
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

Empty DB: open the site and create the first **admin**. Seeded demo accounts are listed in the root README.

## 3. Deploy on Vercel

Repo is already on GitHub (`mersh01/lux`).

1. [vercel.com/new](https://vercel.com/new) → import **mersh01/lux**.
2. Framework: **Next.js** (root of the repo — not `mobile/`).
3. **Environment variables** (Production + Preview):

| Name | Value |
|---|---|
| `DATABASE_URL` | Same pooled URL as local |
| `DIRECT_URL` | Same direct/session URL as local |
| `AUTH_SECRET` | Strong random string (can match local) |
| `APP_URL` | `https://YOUR_PROJECT.vercel.app` (update after first deploy if needed) |
| `CHAPA_SECRET_KEY` | Optional until live payments |
| `TELEGRAM_BOT_TOKEN` | Optional |
| `TELEGRAM_WEBHOOK_SECRET` | Required for webhook mode |

4. Deploy. Build runs `prisma generate && next build` via `npm run build`.
5. After the URL is known, set `APP_URL` to that HTTPS origin and redeploy (needed for Chapa / Telegram return links).

## 4. After go-live

- Chapa webhook: `https://YOUR_DOMAIN/api/payments/webhook`
- Telegram webhook setup:  
  `GET https://YOUR_DOMAIN/api/bot/telegram?action=set&key=YOUR_WEBHOOK_SECRET&url=https://YOUR_DOMAIN`
- Flutter app: set API base URL to `https://YOUR_DOMAIN`

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Can't reach database server at localhost:5440` | `.env` still local — switch to Supabase URLs or start local Postgres |
| Prisma `prepared statement` errors | Ensure `DATABASE_URL` has `pgbouncer=true` on port **6543** |
| `db push` fails on pooler | Use `DIRECT_URL` (port **5432**) correctly in schema `directUrl` |
| Vercel build OK, login fails | Env vars missing on Vercel, or `AUTH_SECRET` empty |
