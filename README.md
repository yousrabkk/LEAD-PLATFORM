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
The MVP stores everything in one JSON file (`.data/db.json`, override with `DATA_DIR`). That is fine for a
pilot on one server with a persistent disk. It will **not** persist on serverless hosts (e.g. Vercel).
`prisma/schema.prisma` is the PostgreSQL target from the PRD; all reads/writes go through `src/lib/db.ts`
and `src/lib/leads.ts`, so the swap is contained. That schema has not been run against a database yet.

## Before going live
- Set `SESSION_SECRET`, serve over HTTPS, back up `DATA_DIR`.
- Agree retention/deletion rules with MCVP Marketing and IM/EM (PRD §14) — nothing deletes leads automatically.
- Rate limiting is in-memory (per process). Put a real limiter in front if you run several instances.
- The wilaya→LC map starts with each LC's home city only. Fill in the rest under **Local Committees**.
