# Environment variables

No secrets are hard-coded. Copy `.env.example` values into your host's env dashboard (Vercel → Settings → Environment Variables) for production.

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | No (default 8507) | Local server port |
| `SEED_DEMO_DATA` | No (default `1`) | `1` seeds labelled demo content; set `0` for a clean production database |
| `POLITICIAN_DB_FILE` | No | Path to JSON store (default `data/db.json`) |
| `SUPABASE_URL` | Production | Supabase project URL (migration path) |
| `SUPABASE_ANON_KEY` | Production | Public anon key (RLS-protected) |
| `SUPABASE_SERVICE_ROLE_KEY` | Production (server only) | Staff API access; never expose client-side |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production (Next.js) | Browser-safe Supabase config |
| `META_ACCESS_TOKEN` | Social publishing | Facebook Page / Instagram Graph API token (official app, Page admin consent) |
| `META_PAGE_ID` | Social publishing | Facebook Page ID to post to |
| `X_BEARER_TOKEN` / `X_API_KEY` / `X_API_SECRET` / `X_ACCESS_TOKEN` / `X_ACCESS_SECRET` | Social publishing (X) | X API v2 credentials (paid tiers may apply) |
| `MSG91_AUTH_KEY` or `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` | OTP login (Phase 2) | SMS OTP provider for admin/citizen OTP |
| `OPENAI_API_KEY` (optional) | Assistant upgrade only | LLM grounding must stay KB-only with refusal rules; keys server-side only |

WhatsApp: **no API posting by design** (walkthrough constraint) — the site uses tap-to-call and `https://wa.me/<number>` manual-share links only.
