# Deployment guide

## Option A — Run today on any Node host (delivered build)

```sh
cd politician-platform
# production-ish: clean content, keep demo staff until you create real ones
SEED_DEMO_DATA=0 PORT=8507 node server.js
```

- Public site: `/` · Admin: `/admin.html`
- Data persists in `data/db.json` (atomic temp-file rename writes). Back this file up privately.
- Put behind HTTPS (reverse proxy / host TLS) before collecting real citizen data.

## Option B — Vercel (zero-config for this build)

1. Push this folder to GitHub.
2. vercel.com → **Add New → Project** → import the repo → **Deploy** (framework: Other; no build command needed — `server.js` is the entry; for Vercel's Node runtime set the start command if prompted).
3. Note: serverless filesystems are ephemeral — for durable per-instance storage use Option C (Supabase) or a small always-on Node host (Render/Railway/Fly) with a persistent disk for `data/db.json`.

## Option C — Production (recommended): Next.js + Supabase on Vercel

1. Create Supabase project → run `supabase/schema.sql` in the SQL editor.
2. Create Storage buckets: `activities`, `grievance-photos`, `evidence` (private; signed URLs for staff).
3. Scaffold Next.js (App Router + TypeScript + Tailwind + shadcn/ui) and port `lib/store.js` operations to Supabase queries / Server Actions (see ARCHITECTURE.md mapping).
4. Add **next-intl** with `[locale]` routes (`en`, `te`) — the current EN/TE dictionary keys map 1:1.
5. Auth: Supabase Auth (email + optional phone OTP via MSG91/Twilio); mirror roles into `app_users.role`; enforce with RLS + server checks.
6. Social: create Meta/X developer apps, complete Page/Business verification, store tokens as server env vars; queue jobs already modelled in `social_jobs`.
7. Set all env vars from `docs/ENVIRONMENT_VARIABLES.md`; run `node test-store.js` equivalents (API route tests) in CI.

## First-day checklist for the office

1. Change every demo password (Admin → Users) and remove unused demo accounts.
2. Admin → Website settings: real name/designation/constituency/phones/socials.
3. Replace demo activities/manifesto with approved real content; publish via the approval flow.
4. Print the QR (bottom-nav QR button → Download) for events/banner use; test-scan it with a phone.
5. Brief staff: who creates, who approves, who resolves grievances (role owners per module).
