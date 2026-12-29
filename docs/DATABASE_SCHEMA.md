# Database schema

Live source of truth: `supabase/schema.sql` (PostgreSQL). The local build stores the same shapes in `data/db.json`.

## Tables

| Table | Key columns | Notes |
|---|---|---|
| `app_users` | id, name, email (unique), password_hash, role, active | Roles: `super_admin, approver, office_manager, content_editor, grievance_officer, analyst` |
| `site_settings` | id=1, representative_name, designation, constituency, office_phone, whatsapp_number, email, address, office_hours, welcome_en/te, social (jsonb), video_intro_url | Single-row settings |
| `activities` | title_en/te, body_en/te, date_key, location, category, media (jsonb), project_ref, status (draft/pending/approved/rejected/published), created_by, approved_by/at, published_at | Approval workflow |
| `manifesto_promises` | title_en/te, description_en/te, category, target_area, planned_date, status (Planned/In Progress/Completed/Delayed), progress_pct, evidence (jsonb), docs (jsonb) | Evidence-backed claiming |
| `grievances` | ticket (unique, e.g. GR-1024), name, **phone (PII)**, ward, category, description, photo_url, location_note, consent, priority, assignee, status (6-step), resolution_note, evidence_url, history (jsonb), internal_notes (jsonb, staff-only) | Public tracking uses `public_grievance_tracking` view (no name/phone/description) |
| `reviews` | rating 1–5, text, name, ward, status (pending/approved/rejected), moderated_by/at | Approved-only public display |
| `events` | title_en/te, date_key, time, venue, description_en/te | |
| `volunteers` | name, phone (PII), area, interest, consent | Staff-only reads |
| `kb_entries` | question_en/te, keywords (text[]), answer_en/te, action | Assistant answers only from here |
| `social_jobs` | activity_id, channel (facebook/instagram/x/whatsapp_manual), text, status (queued/publishing/published/failed), provider_id, error | Official APIs only; WhatsApp = manual |
| `audit_logs` | actor_id/name, role, action, target, details, created_at | Append-only |

## Rules

- Ticket numbers are sequential (`GR-####`) from a counter — unique by constraint.
- Grievance status flow: Submitted → Received → Assigned → In Progress → Resolved → Closed.
- Internal notes and citizen phone numbers never leave staff-scoped views.
- Demo seed (`SEED_DEMO_DATA=1`, default for local testing) vs production (`=0`, empty content, demo users retained only until replaced).
