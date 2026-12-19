# AIESEC Algeria — Lead Platform (MVP)

Public lead form (built from the approved design) + admin console: automatic LC routing,
follow-up pipeline, campaign analytics, role-based access, audit trail. Next.js 16 · React 19 · TypeScript.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
# production:
npm run build && npm start
```

| URL | What |
|---|---|
| `/` | Public lead form (`/?c=<campaign-slug>&s=qr` ties a lead to a campaign and source) |
| `/admin/signup` | Create the **first** administrator (only works while no user exists) |
| `/admin/login` | Sign in |
| `/admin` | Dashboard (national, or LC-scoped for LC users) |

After the first sign-up, the National Admin creates every other account under **Users**.
Use **Load 70 demo leads** on the dashboard to explore; **Remove demo data** deletes only those.

## What's in it (PRD mapping)
- FR-01 mobile-first form with validation, offline queue (stored on the device, auto-synced) 
- FR-02 campaign + source on every lead · FR-03 rule-based routing (`src/lib/routing.ts`)
- FR-04 duplicate detection (same phone or email → no overwrite, re-submission logged on the original)
- FR-05 roles: National Admin, National Marketing, LC Marketing, Viewer — enforced server-side
- FR-06 full lifecycle + interaction notes + status history · FR-07 dashboards · FR-08 CSV export · audit log

Routing order: campaign LC → LC chosen by the person → city/wilaya → interest rule → national queue.

## Data storage
Data lives in Supabase Postgres (project `aiesec-lead-platform`, ref `zroqgunsxfkhkuydurab`), in the private
`app` schema, which the Supabase Data API does not expose. The server connects with `DATABASE_URL` as the
`app_server` role (see `.env.example`; local values go in `.env.local`). The schema is in `supabase/migrations/`.
All reads/writes go through `src/lib/db.ts`. `prisma/schema.prisma` is the original PRD reference and is not used.

`read()` loads the whole database and writes are serialized; fine for a pilot, replace with targeted
queries if lead volume grows large.

To set a new database password (e.g. for another environment), run in the Supabase SQL editor
`alter role app_server password '<new password>';` and update `DATABASE_URL` everywhere.

## Before going live
- Set `DATABASE_URL` and `SESSION_SECRET` on the host, serve over HTTPS, set up database backups
  (the Supabase free plan has no automatic ones and pauses idle projects).
- Agree retention/deletion rules with MCVP Marketing and IM/EM (PRD §14) — nothing deletes leads automatically.
- Rate limiting is in-memory (per process). Put a real limiter in front if you run several instances.
- The wilaya→LC map starts with each LC's home city only. Fill in the rest under **Local Committees**.
