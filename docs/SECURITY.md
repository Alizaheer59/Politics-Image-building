# Security & privacy

## Implemented in this build

- **Passwords:** PBKDF2-HMAC-SHA256 (60,000 iterations, per-user salt), constant-time verify. No plaintext storage.
- **Sessions:** random 24-byte tokens, HttpOnly + SameSite=Lax cookies, 8-hour expiry, server-side revocation on logout.
- **RBAC:** every `/api/admin/*` route checks the session user's role server-side (`lib/store.js` `ROLE_PERMS`). The UI hiding buttons is cosmetic only — e.g. a Content Editor calling grievance APIs receives 403 (verified live in testing).
- **Public PII safety:** `/api/track` and `/api/wards` return only ticket/category/ward/status/counts. Internal notes, names, phones and descriptions never leave staff-scoped admin endpoints.
- **Validation:** mobile format (10-digit Indian), consent required, rating 1–5, status enums, required titles. Duplicate grievances (same phone+text within 24h) rejected with the existing ticket.
- **Rate limiting:** 30 requests/min/IP on mutating public + assistant endpoints (429 beyond).
- **Spam flagging:** review text matching spam patterns (`free money`, links, `click here`…) is auto-rejected pending human review; all reviews are moderated before display.
- **Headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN` on static files.
- **Audit log:** every admin mutation records actor, role, action, target, timestamp.
- **Assistant honesty:** answers only from the approved KB; unknown questions return an explicit refusal + call/WhatsApp path. No eligibility or announcement fabrication.

## Data handling (DPDP-minded)

- Collect minimum: name, mobile, ward, issue, consent. Photos recorded by file name in this build (production: Supabase Storage with signed URLs + file-type/size validation at upload).
- Citizen data is never displayed publicly, never sold, and deletable via export/erasure on request (admin-managed).
- Backups: `data/db.json` — back it up privately; restrict file permissions on the host.

## Before any real deployment (required checklist)

1. Change **all** demo passwords; create real staff accounts; delete unused demo users.
2. Put the site behind **HTTPS** (Vercel/your host) and set `Secure` on the session cookie in production configuration.
3. Move to **Supabase** (`supabase/schema.sql`) with RLS enabled; keep the public tracking view PII-free.
4. Add CSRF tokens if cookies become cross-site; keep SameSite=Lax until then.
5. Wire official social APIs with the office's own app credentials (see ENVIRONMENT_VARIABLES.md); never store tokens client-side.
6. Confirm election-period rules (including political-ad certification) with campaign counsel before paid promotion.
