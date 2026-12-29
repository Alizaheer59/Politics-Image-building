# Testing report

**Date:** 29 December 2026 · **Build:** v1.0 (zero-dependency Node server + browser UIs)

## Automated logic tests — `node test-store.js` → **31 passed, 0 failed**

- Auth: PBKDF2 verify accepts correct / rejects wrong passwords; RBAC matrix checks (super_admin wildcard, editor cannot approve).
- Grievances: ticket format `GR-####`; public tracking exposes **no** name/phone; consent + mobile validation; 24h duplicate block returns existing ticket; assignee update flows; internal notes never leak into public history.
- Content workflow: draft → submit → approve → publish; drafts stay hidden publicly; audit entries written for approve transition.
- Reviews: clean review starts pending; spam-pattern text auto-rejected; moderation approve publishes.
- Assistant: known question answered (EN + TE); unknown question (scheme eligibility) honestly refused — no fabrication.
- Manifesto/stats/report shapes; volunteer consent enforcement.

## Browser end-to-end (Playwright + Chrome, mobile + desktop viewports)

Public site:
- Homepage renders (hero, stats, 3 activities, 3 manifesto cards); **Telugu toggle** switches all UI + hero text correctly.
- Grievance: submitted real form → ticket **GR-1025** issued → tracking view shows `Submitted` timeline.
- Assistant: asked “How do I track my complaint?” → correct KB answer with grievance action.
- Review: 5-star submission accepted (pending moderation).
- QR modal: grievance QR image generated (data URL) and downloadable.
- Mobile 390px: **0px horizontal overflow**.

Admin dashboard:
- Login as Content Editor → dashboard stats render (8 cards).
- **Approval workflow:** created activity (draft) → Submit → Approve → Publish all succeeded via real buttons; banner confirmations shown.
- **RBAC live check:** editor opening Grievances received `403 You don't have permission` (server-enforced), UI handled gracefully.
- Manager login → grievance GR-1025 opened and saved an update ✓; review moderation Approve ✓; monthly report built (Dec 2026: 2 published, 3 received, manifesto progress listed) with PDF button enabled.
- Zero uncaught page errors across all flows.

## Bug found & fixed during testing

`requirePerm(...) || requirePerm(...)` on the events route sent a 403 header and then continued, crashing Node with `ERR_HTTP_HEADERS_SENT`. Fixed by checking both permissions without double-sending, plus a headers-sent guard in the top-level error handler. Re-ran full suite after the fix: all green.

## Not yet verified (needs real credentials/devices)

- Official social posting (requires the office's Facebook Page / Instagram Business / X developer apps) — implemented as an honest queue with activation instructions.
- Supabase production migration (schema provided; local build is the tested reference behaviour).
- Real-device OTP SMS (provider keys required) — admin email/password login is the delivered path.
