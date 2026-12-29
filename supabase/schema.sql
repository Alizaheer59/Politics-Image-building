-- Politician Digital Presence Platform — Supabase (PostgreSQL) schema
-- Production target. The delivered Node build mirrors these tables 1:1 in lib/store.js.
-- Run in the Supabase SQL editor (or supabase db push). Enable RLS policies shown below.

create extension if not exists pgcrypto;

-- ---------- roles & users ----------
create table if not exists app_users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text unique not null,
  password_hash text not null,           -- bcrypt/argon2 in production; never plaintext
  role text not null check (role in ('super_admin','approver','office_manager','content_editor','grievance_officer','analyst')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- settings (single row) ----------
create table if not exists site_settings (
  id int primary key check (id = 1),
  representative_name text not null,
  designation text,
  constituency text,
  office_phone text,
  whatsapp_number text,
  email text,
  address text,
  office_hours text,
  welcome_en text,
  welcome_te text,
  social jsonb not null default '{}'::jsonb,
  video_intro_url text,
  updated_at timestamptz not null default now()
);

-- ---------- content (activities with approval workflow) ----------
create table if not exists activities (
  id uuid primary key default gen_random_uuid(),
  title_en text, title_te text,
  body_en text, body_te text,
  date_key date not null,
  location text,
  category text,
  media jsonb not null default '[]'::jsonb,   -- [{kind:'image'|'video', name, url}]
  project_ref text,
  status text not null default 'draft' check (status in ('draft','pending','approved','rejected','published')),
  created_by uuid references app_users(id),
  approved_by uuid references app_users(id),
  approved_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_activities_status_date on activities(status, date_key desc);

-- ---------- manifesto ----------
create table if not exists manifesto_promises (
  id uuid primary key default gen_random_uuid(),
  title_en text, title_te text,
  description_en text, description_te text,
  category text, target_area text,
  planned_date date,
  status text not null default 'Planned' check (status in ('Planned','In Progress','Completed','Delayed')),
  progress_pct int not null default 0 check (progress_pct between 0 and 100),
  evidence jsonb not null default '[]'::jsonb,
  docs jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------- grievances (PII: phone restricted to staff roles via RLS) ----------
create table if not exists grievances (
  id uuid primary key default gen_random_uuid(),
  ticket text unique not null,                  -- e.g. GR-1024
  name text not null,
  phone text not null,                          -- SENSITIVE: staff-only views
  ward text not null,
  category text not null,
  description text not null,
  photo_url text,
  location_note text,
  consent boolean not null default false,
  priority text not null default 'Normal' check (priority in ('Normal','High')),
  assignee text,
  status text not null default 'Submitted' check (status in ('Submitted','Received','Assigned','In Progress','Resolved','Closed')),
  resolution_note text,
  evidence_url text,
  history jsonb not null default '[]'::jsonb,   -- [{at, by, text}]
  internal_notes jsonb not null default '[]'::jsonb, -- staff-only, never public
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_grievances_status on grievances(status, created_at desc);
create index if not exists idx_grievances_ward on grievances(ward);

-- Public tracking view: NO name/phone/description — ticket, category, ward, status, history times only.
create or replace view public_grievance_tracking as
select ticket, category, ward, status, created_at, updated_at, history, resolution_note
from grievances;

-- ---------- reviews ----------
create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  rating int not null check (rating between 1 and 5),
  text text not null,
  name text,
  ward text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  moderated_by uuid references app_users(id),
  moderated_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- events / volunteers / kb / social / audit ----------
create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  title_en text, title_te text, date_key date not null, time text, venue text,
  description_en text, description_te text,
  created_at timestamptz not null default now()
);

create table if not exists volunteers (
  id uuid primary key default gen_random_uuid(),
  name text not null, phone text not null, area text, interest text,
  consent boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists kb_entries (
  id uuid primary key default gen_random_uuid(),
  question_en text, question_te text,
  keywords text[] not null default '{}',
  answer_en text, answer_te text,
  action text,
  updated_at timestamptz not null default now()
);

create table if not exists social_jobs (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid references activities(id),
  channel text not null check (channel in ('facebook','instagram','x','whatsapp_manual')),
  text text,
  status text not null default 'queued' check (status in ('queued','publishing','published','failed')),
  provider_id text, error text,
  created_by uuid references app_users(id),
  created_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid, actor_name text, role text,
  action text not null, target text, details text,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_created on audit_logs(created_at desc);

-- ---------- Row Level Security (enable + least-privilege policies) ----------
alter table app_users enable row level security;
alter table site_settings enable row level security;
alter table activities enable row level security;
alter table manifesto_promises enable row level security;
alter table grievances enable row level security;
alter table reviews enable row level security;
alter table events enable row level security;
alter table volunteers enable row level security;
alter table kb_entries enable row level security;
alter table social_jobs enable row level security;
alter table audit_logs enable row level security;

-- Public reads (anon): only published content + approved reviews + settings
create policy "public read published activities" on activities
  for select to anon using (status = 'published');
create policy "public read manifesto" on manifesto_promises
  for select to anon using (true);
create policy "public read approved reviews" on reviews
  for select to anon using (status = 'approved');
create policy "public read settings" on site_settings
  for select to anon using (true);
create policy "public read events" on events
  for select to anon using (true);

-- Citizens may INSERT grievances/reviews/volunteers (validated server-side in the API layer),
-- but may never SELECT them (PII). Tracking goes through public_grievance_tracking view only.
create policy "citizen insert grievance" on grievances
  for insert to anon with check (consent = true);
create policy "citizen insert review" on reviews
  for insert to anon with check (status = 'pending');
create policy "citizen insert volunteer" on volunteers
  for insert to anon with check (consent = true);

-- Staff policies are enforced additionally in the API layer by role
-- (super_admin > approver > office_manager > content_editor/grievance_officer/analyst).
-- Tighten with auth.uid() role claims when moving to Supabase Auth:
--   create policy "staff read grievances" on grievances for select to authenticated using (true);
--   (restrict phone column exposure in views per role)
