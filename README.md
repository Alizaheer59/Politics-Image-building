# Politician Digital Presence &amp; Citizen Engagement Platform

**Your work. Visible. Accountable.** — a bilingual (English/Telugu) public website + secure office dashboard for a public representative: daily activities with approvals, manifesto tracking, citizen grievances with ticket tracking, moderated genuine reviews, an approved-knowledge AI assistant, event QR codes, and a monthly work report.

## Run it (30 seconds, no install)

```sh
cd politician-platform
node server.js
# Public site:  http://localhost:8507
# Office login: http://localhost:8507/admin.html
```

Zero dependencies (Node 18+ only). The PDF/QR libraries are vendored locally (`js/lib/`), so everything works offline after first load.

### Demo logins (change immediately for any real deployment)

| Email | Password | Role |
|---|---|---|
| admin@office.local | Admin@123 | Super Admin |
| approver@office.local | Approve@123 | Approver |
| manager@office.local | Manager@123 | Office Manager |
| editor@office.local | Editor@123 | Content Editor |
| officer@office.local | Officer@123 | Grievance Officer |

## What the public sees

- **Home:** hero with representative details, latest activities, manifesto progress, upcoming events, grievance CTA, contact/social links.
- **Activities:** published posts only (image/video/text, EN+TE, date/location/category), with search + category filter.
- **Manifesto tracker:** Planned / In Progress / Completed / Delayed with progress % and evidence links. Completion is an office claim backed by evidence — never fabricated.
- **Grievances:** name, mobile, village/ward, category, description, optional photo name + location, consent → instant ticket (e.g. `GR-1025`). **Track** by ticket number shows status timeline only — name/phone/description are never public.
- **Reviews:** 1–5 stars + feedback, moderated before display; spam-pattern text is auto-rejected. No fake reviews, ever.
- **Assistant:** answers only from the approved office knowledge base (Admin → Assistant knowledge), EN/TE, with suggested questions, tap-to-call and WhatsApp. If unsure, it says so.
- **QR:** bottom-nav QR button opens a scannable QR to the grievance form (printable poster use).
- **Events + volunteers:** upcoming events list; volunteer registration with consent.

## What the office team gets (Admin dashboard)

Separate login at `/admin.html`, role-based (server-enforced):

Dashboard (posts, grievances, resolved, avg. rating, stale-issue alerts, ward bars) · Activities with **Draft → Pending → Approved → Published** workflow + audit trail · Grievance management (status, assignee, priority, internal notes, resolution evidence) · Review moderation · Manifesto CRUD with evidence · Events · Volunteers · Assistant KB editing · Social queue (Facebook Page / Instagram Business / X via official APIs once connected; WhatsApp = manual share only) · Monthly work report (PDF download) · Website settings · Users &amp; roles (Super Admin) · Audit log.

Roles: `super_admin`, `approver`, `office_manager`, `content_editor`, `grievance_officer`, `analyst` (citizens need no account).

## Customize for a real representative

1. **Admin → Website settings:** name, designation, constituency, phone, WhatsApp number, address, hours, welcome text (EN/TE), social links, intro video URL.
2. Replace demo activities/manifesto/reviews with real content (Admin modules); delete demo grievances after go-live review.
3. Change all demo passwords (Admin → Users, or recreate users), then set `SEED_DEMO_DATA=0` for a clean production database.
4. Add real photos/videos in activity media rows; add evidence links to manifesto promises as work completes.

## Production path (documented, migration-ready)

This build runs on a dependency-light Node server with a JSON store (`data/db.json`) so it works today anywhere. The production architecture — **Next.js + next-intl + Supabase (Postgres/Auth/Storage) on Vercel** — is fully designed with a ready schema (`supabase/schema.sql`), API map (`docs/API_DOCUMENTATION.md`), security model (`docs/SECURITY.md`), and env-var list (`docs/ENVIRONMENT_VARIABLES.md`). See `docs/ARCHITECTURE.md` for the migration steps. Nothing in the UI needs to change; only the transport layer swaps.

## Tests

```sh
node test-store.js   # 31 checks: auth/RBAC, grievance lifecycle + PII-leak guard,
                     # approval workflow, review moderation + spam flag,
                     # assistant refusal on unknown questions, reports, volunteers
```

## Docs

- `GITHUB_RESEARCH.md` — repository research &amp; reuse verdicts
- `docs/ARCHITECTURE.md` · `docs/DATABASE_SCHEMA.md` · `docs/API_DOCUMENTATION.md` · `docs/SECURITY.md` · `docs/DEPLOYMENT_GUIDE.md` · `docs/ENVIRONMENT_VARIABLES.md` · `docs/TESTING_REPORT.md`

## Honest limitations (by design, per the walkthrough)

- Auto-posting needs the office's own Facebook Page / Instagram Business-or-Creator / X app approvals — queued jobs say exactly that; WhatsApp status/groups automation is intentionally **not** implemented (manual share only).
- The assistant cannot invent scheme eligibility or announcements; unknown questions get a clear “I don't know — call the office.”
- Election-period rules apply (including political-ad certification) — confirm before campaign use.
- Demo data is clearly labelled; replace it with real, approved content before public launch.

MIT licensed — see `LICENSE` (vendored jsPDF/qrcodejs keep their MIT notices in `js/lib/`).
