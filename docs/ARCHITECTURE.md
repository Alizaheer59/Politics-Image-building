# Architecture

## Delivered build (runs today, zero dependencies)

```
Browser (public site + admin SPA)
   │  fetch JSON (same origin, HttpOnly session cookie for admin)
   ▼
server.js  (Node http, built-ins only)
   ├─ Static hosting: index.html, admin.html, css/, js/, icons/
   ├─ Public APIs: settings, activities, manifesto, reviews, events,
   │              wards, track, assistant, grievances, volunteers
   ├─ Auth: PBKDF2 password verify, 8h HttpOnly sessions, rate limiting
   ├─ RBAC: server-side permission checks on every /api/admin/* route
   └─ Audit: every mutation writes an audit_logs entry (actor, action, target)
        │
        ▼
lib/store.js  (domain logic: approval workflow, ticket lifecycle,
               moderation, KB-only assistant, stats/reports)
        │
        ▼
data/db.json  (atomic write via temp-file rename; gitignored)
```

Design intent: the transport (this Node server) is deliberately thin. All
business rules live in `lib/store.js` functions that map 1:1 to SQL tables,
so migrating to Postgres changes persistence, not behaviour.

## Production target (documented migration path)

| Layer | Delivered build | Production |
|---|---|---|
| Frontend | Vanilla HTML/CSS/JS (same UI) | Next.js (App Router) + TypeScript + Tailwind + shadcn/ui components, Framer Motion micro-animations |
| i18n | Built-in EN/TE dictionary (`js/app.js` T object, message-key shaped) | **next-intl** (MIT) with `[locale]` routes `/en`, `/te` — drop-in: keys already match |
| API | `server.js` route handlers | Next.js Route Handlers / Server Actions calling the same store functions, backed by Supabase |
| Database | JSON file (`data/db.json`) | **Supabase Postgres** via `supabase/schema.sql` (RLS policies included) |
| Auth | Email+PBKDF2, HttpOnly cookie sessions, role checks | Supabase Auth (email/OTP) + `app_users.role` claims; OTP via MSG91/Twilio |
| Storage | Media URLs / file names recorded; uploads via URL rows | Supabase Storage buckets (`activities`, `grievance-photos`, `evidence`) with signed URLs |
| AI assistant | Reviewed KB matcher (refuses unknown) | Same KB in Postgres; optional LLM only with KB-grounding + refusal rules, keys server-side |
| Social | Queue-only jobs (honest status) | Meta Graph API (FB Page/IG), X API v2 — credentials in env, see ENVIRONMENT_VARIABLES.md |
| Hosting | Any Node host / static+API | Vercel (frontend+API) + Supabase (db/auth/storage) |

## Module map (delivered)

- `lib/store.js` — users/roles, settings, activities+workflow, manifesto, grievances, reviews, events, volunteers, KB assistant, stats, monthly report, audit.
- `server.js` — routing, sessions, rate limiting, RBAC gate, static files.
- `index.html` + `js/app.js` — public site (home, activities, manifesto, grievance+track, reviews, events/volunteers, QR modal, assistant panel).
- `admin.html` + `js/admin.js` — office dashboard (13 modules).
- `supabase/schema.sql` — production Postgres schema + RLS.

## Content approval workflow (state machine)

`draft → pending → approved → published` (plus `rejected`, and `published → draft` unpublish).
Only `published` activities are public. Transitions: editor/manager submit; approver/super-admin approve/reject/publish. Every transition writes an `activity.*` audit entry with actor + timestamp.

## Grievance lifecycle

`Submitted → Received → Assigned → In Progress → Resolved → Closed`, priority Normal/High, assignee name, internal notes (staff-only), resolution note (public on tracking once resolved/closed). Duplicate same-phone+same-text within 24h is rejected with the existing ticket shown.
