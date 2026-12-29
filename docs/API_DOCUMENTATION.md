# API documentation

Base: same origin. JSON everywhere. Errors: `{ "error": "message" }` with proper HTTP codes (400 validation, 401 login required, 403 forbidden, 404 not found, 429 rate-limited).

## Public (no login)

| Method | Route | Description |
|---|---|---|
| GET | `/api/health` | Liveness |
| GET | `/api/settings` | Site settings (names, contacts, socials) |
| GET | `/api/activities?category=&q=` | Published activities only (search + category filter) |
| GET | `/api/manifesto` | All promises with status/progress/evidence |
| GET | `/api/reviews` | Approved reviews only |
| GET | `/api/events` | Upcoming events |
| GET | `/api/wards` | Aggregated grievance counts by ward (no PII) |
| GET | `/api/track?ticket=GR-1024` | Public ticket status (ticket, category, ward, status, history, resolution note) — **no name/phone/description** |
| POST | `/api/assistant` `{question, lang}` | KB answer `{found, text, action, source}`; `found:false` = honest refusal |
| POST | `/api/grievances` | Citizen submission → `{ticket}`. Validates mobile (10-digit), consent; blocks 24h duplicates |
| POST | `/api/reviews` | `{rating, text, name, ward}` → pending (or auto-rejected on spam patterns) |
| POST | `/api/volunteers` | Volunteer registration with consent |

## Auth

| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/login` `{email, password}` | Sets HttpOnly `pp_session` cookie (8h) |
| GET | `/api/auth/me` | Current user |
| POST | `/api/auth/logout` | Clears session |

## Admin (session + RBAC enforced server-side)

| Method | Route | Permission |
|---|---|---|
| GET | `/api/admin/stats` | any staff role |
| GET | `/api/admin/activities` | content.read |
| POST | `/api/admin/activities` | content.create |
| POST | `/api/admin/activities/:id/submit` | content.create |
| POST | `/api/admin/activities/:id/approve` | content.approve |
| POST | `/api/admin/activities/:id/reject` | content.approve |
| POST | `/api/admin/activities/:id/publish` | content.approve |
| POST | `/api/admin/activities/:id/unpublish` | content.approve |
| POST | `/api/admin/activities/:id/update` | content.create |
| GET | `/api/admin/grievances?status=` | grievance.read |
| PATCH | `/api/admin/grievances/:id` | grievance.update |
| GET | `/api/admin/reviews` | reviews.moderate / analytics.read |
| POST | `/api/admin/reviews/:id/moderate` `{decision}` | reviews.moderate |
| GET/POST | `/api/admin/manifesto` | POST = content.create |
| GET/POST | `/api/admin/events` | POST = events.manage or content.create |
| GET | `/api/admin/volunteers` | volunteers.read |
| GET/POST | `/api/admin/kb` | POST = super_admin/approver |
| POST | `/api/admin/social/publish` | content.approve (queues job) |
| POST | `/api/admin/settings` | super_admin only |
| GET/POST | `/api/admin/users` | super_admin only |
| GET | `/api/admin/audit` | any staff |
| GET | `/api/admin/report?month=YYYY-MM` | analytics.read / grievance.read |

Role matrix lives in `lib/store.js` (`ROLE_PERMS`): `super_admin:*`, `approver: content.approve…`, `office_manager: content.create + grievance.update/assign + reviews.moderate…`, `content_editor: content.create/read`, `grievance_officer: grievance.read/update`, `analyst: analytics.read`.
