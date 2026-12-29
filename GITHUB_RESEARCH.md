# GitHub Research — Politician Digital Presence & Citizen Engagement Platform

**Date:** 29 December 2026 · **Method:** GitHub search + GitHub API metadata (stars, licence, last push, size). **Rule applied:** no code copied without a permissive licence + attribution; patterns may be studied and re-implemented originally.

## Summary verdict

| Repository | URL | Purpose | Stack | Licence | Last push | Reuse decision |
|---|---|---|---|---|---|---|
| tsunami03/grievance-portal-4 | https://github.com/tsunami03/grievance-portal-4 | Citizen complaint portal pattern (ticket + status) | JavaScript (Vercel demo) | **None detected (API)** — treat as ARR | 2023-05-27 (stale) | **Pattern only.** Ticket-number idea already in spec; do not copy code. |
| kasimshah19/smart-citizen-grievance-system | https://github.com/kasimshah19/smart-citizen-grievance-system | G2C portal: RBAC, geo, SLA alerts, analytics | JavaScript/Node | **None detected** | 2026-10-02 | **Pattern only.** SLA/RBAC concepts noted; original implementation. |
| sachin-saroj/CivicResolve | https://github.com/sachin-saroj/CivicResolve | Civic grievance + SLA + RBAC + analytics | TypeScript | **None detected** | 2026-10-24 | **Pattern only.** Do not copy. |
| cyberbloke9/political-accountability-platform | https://github.com/cyberbloke9/political-accountability-platform | Promise/manifesto tracking with verification | TypeScript | MIT | 2026-02-04 | **Pattern only** (small, niche). Manifesto fields re-implemented from spec. |
| abdulrehmankz1/political-website | https://github.com/abdulrehmankz1/political-website | Campaign site (Next.js App Router) | Next.js | None detected via API | — | **Not reused.** CRM-specific forms flow ≠ grievance system. |
| Kiranism/next-shadcn-dashboard-starter | https://github.com/Kiranism/next-shadcn-dashboard-starter | Admin dashboard starter (tables/forms/auth patterns) | Next.js 16, Tauri? no — Next.js + shadcn/ui + Tailwind v4 + TS | **MIT** ★7,418 | 2026-12-20 (active) | **Reference for production upgrade.** Layout/table patterns are MIT; this build uses a dependency-light original shell first, documented migration path in ARCHITECTURE.md. |
| shadcndashboard/next-shadcn-dashboard | https://github.com/shadcndashboard/next-shadcn-dashboard | Admin dashboard starter | Next.js 16, shadcn/ui, Tailwind v4 | **MIT** ★38 | 2026-08-26 | Same as above — alternative if the team prefers it. |
| amannn/next-intl | https://github.com/amannn/next-intl | Next.js internationalisation | TS library | **MIT** ★4,408 | 2026-12-27 (active) | **Recommended production i18n library.** This v1 uses a tiny built-in EN/TE dictionary with the same message-key shape so migration is drop-in. |

## Security observations (all candidates)

- Student/hackathon grievance repos frequently ship **client-side-only auth, hard-coded demo credentials, and no licence**. They must never be deployed as the system of record for citizen PII (mobile numbers, photos).
- Any reuse would require: server-side sessions, bcrypt/argon2 password hashing, rate limiting, file-type/size validation, audit logs, and RLS in Postgres — all included in this project's design (see SECURITY.md) regardless of template choice.
- Dashboard starters (MIT) are safe to adopt as <em>shells</em>, but their demo auth/billing must be replaced with role-based office auth before handling grievance data.

## Integration approach chosen for this delivery

1. **Original code only** for domain logic (activities, manifesto, grievances, reviews, assistant, approvals).
2. **Bundled, licence-clean libraries only:** jsPDF (MIT, for monthly-report PDF), qrcodejs (MIT, QR links) — both vendored locally, no CDN at runtime.
3. **Production path documented:** Next.js + next-intl (MIT) + Supabase (Postgres + Auth + Storage) — schema provided in `supabase/schema.sql`; the delivered runnable app uses a zero-dependency Node server with the identical data model in `lib/store.js` so it runs today on a laptop/Vercel-style static+API host and migrates without redesign.
4. No repository was cloned into this project. No third-party code is included beyond the two vendored MIT libraries above and system fonts.
