-- VANTYX starter schema. Apply in Supabase SQL Editor.
create type public.app_role as enum ('player','moderator','admin','superadmin');
create type public.demon_status as enum ('rated','unrated','pending');
create type public.submission_status as enum ('pending','approved','rejected');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  country_code text,
  region text,
  avatar_url text,
  created_at timestamptz not null default now()
);
create table public.user_roles (
  user_id uuid references auth.users(id) on delete cascade,
  role public.app_role not null default 'player',
  granted_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  primary key(user_id, role)
);
create table public.demons (
  id uuid primary key default gen_random_uuid(),
  level_id text,
  name text not null,
  creator text,
  verifier text,
  difficulty text not null default 'Unrated',
  rank integer unique,
  points numeric(8,2) not null default 0,
  status public.demon_status not null default 'unrated',
  video_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.record_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  demon_id uuid references public.demons(id) on delete set null,
  level_name text not null,
  progress integer not null check(progress between 1 and 100),
  evidence_url text not null,
  status public.submission_status not null default 'pending',
  created_at timestamptz not null default now()
);
create table public.community_votes (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.record_submissions(id) on delete cascade,
  voter_id uuid not null references auth.users(id) on delete cascade,
  vote boolean not null,
  comment text,
  created_at timestamptz not null default now(),
  unique(submission_id, voter_id)
);
create table public.admin_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  accreditation_document_path text not null,
  statement text,
  status public.submission_status not null default 'pending',
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create or replace function public.has_role(required_role public.app_role)
returns boolean language sql stable security definer set search_path=public as $$
  select exists (
    select 1 from public.user_roles
    where user_id=auth.uid()
    and (role=required_role or
      (required_role='moderator' and role in ('admin','superadmin')) or
      (required_role='admin' and role='superadmin'))
  );
$$;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.demons enable row level security;
alter table public.record_submissions enable row level security;
alter table public.community_votes enable row level security;
alter table public.admin_applications enable row level security;
alter table public.audit_logs enable row level security;

create policy "Profiles are publicly readable" on public.profiles for select using(true);
create policy "Users update own profile" on public.profiles for update using(auth.uid()=id) with check(auth.uid()=id);
create policy "Demons are publicly readable" on public.demons for select using(true);
create policy "Admins manage demons" on public.demons for all using(public.has_role('admin')) with check(public.has_role('admin'));
create policy "Users read own submissions and public approved submissions" on public.record_submissions for select using(user_id=auth.uid() or status='approved' or public.has_role('moderator'));
create policy "Users submit own records" on public.record_submissions for insert with check(user_id=auth.uid());
create policy "Moderators review submissions" on public.record_submissions for update using(public.has_role('moderator')) with check(public.has_role('moderator'));
create policy "Votes readable by moderators and submitter" on public.community_votes for select using(public.has_role('moderator') or exists(select 1 from public.record_submissions s where s.id=submission_id and s.user_id=auth.uid()));
create policy "Authenticated community members vote once" on public.community_votes for insert with check(auth.uid()=voter_id and not exists(select 1 from public.record_submissions s where s.id=submission_id and s.user_id=auth.uid()));
create policy "Users apply for admin" on public.admin_applications for insert with check(auth.uid()=user_id);
create policy "Applicants and admins read applications" on public.admin_applications for select using(user_id=auth.uid() or public.has_role('admin'));
create policy "Superadmins review applications" on public.admin_applications for update using(public.has_role('superadmin')) with check(public.has_role('superadmin'));
create policy "Roles visible to self and superadmins" on public.user_roles for select using(user_id=auth.uid() or public.has_role('superadmin'));
create policy "Only superadmins manage roles" on public.user_roles for all using(public.has_role('superadmin')) with check(public.has_role('superadmin'));
create policy "Audit log visible to admins" on public.audit_logs for select using(public.has_role('admin'));
create policy "Authenticated actions may be logged by server" on public.audit_logs for insert with check(auth.uid()=actor_id);
-- For production, write audit entries and perform role grants through trusted Edge Functions.

-- =====================================================================
-- v0.2: Pointercrate SOURCE layer vs VANTYX layer
-- The sync job (Edge Function / server script using the service role, never the desktop app)
-- upserts ONLY into pc_* tables. VANTYX tables are never touched by a sync.
-- =====================================================================
create table public.pc_demons (
  pc_id integer primary key, position integer not null, name text not null, requirement integer,
  video text, thumbnail text, level_id bigint, publisher_pc_id integer, publisher_name text,
  verifier_pc_id integer, verifier_name text, creators jsonb not null default '[]',
  section text not null check (section in ('main','extended','legacy')), fetched_at timestamptz not null default now()
);
create table public.pc_records (
  pc_id integer primary key, demon_pc_id integer not null references public.pc_demons(pc_id) on delete cascade,
  player_pc_id integer, player_name text not null, progress integer not null, video text
);
create table public.pc_players (
  pc_id integer primary key, name text not null, rank integer not null, score double precision not null,
  country_code text, country_name text, subdivision_code text, subdivision_name text, banned boolean not null default false, fetched_at timestamptz not null default now()
);
create table public.pc_nations (code text primary key, name text, rank integer, score double precision);
create table public.pc_sync_runs (id bigint generated always as identity primary key, started_at timestamptz not null default now(), counts jsonb, diff jsonb);

-- VANTYX layer (admin-controlled). Moves are an operation log replayed over the latest Pointercrate order.
create table public.vx_demons (key text primary key, name text not null, creator text, verifier text, video text, level_id text, created_by uuid references auth.users(id), created_at timestamptz not null default now());
create table public.vx_moves (id uuid primary key default gen_random_uuid(), demon_key text not null, to_position integer not null check (to_position >= 1), reason text, created_by uuid references auth.users(id), created_at timestamptz not null default now());
create table public.vx_overrides (demon_key text primary key, rating_status text check (rating_status in ('Rated','Unrated','Pending')), rating_tier text, rating_note text, hidden boolean not null default false, updated_by uuid references auth.users(id), updated_at timestamptz not null default now());

alter table public.pc_demons enable row level security; alter table public.pc_records enable row level security;
alter table public.pc_players enable row level security; alter table public.pc_nations enable row level security; alter table public.pc_sync_runs enable row level security;
alter table public.vx_demons enable row level security; alter table public.vx_moves enable row level security; alter table public.vx_overrides enable row level security;

create policy "pc demons readable" on public.pc_demons for select using(true);
create policy "pc records readable" on public.pc_records for select using(true);
create policy "pc players readable" on public.pc_players for select using(true);
create policy "pc nations readable" on public.pc_nations for select using(true);
create policy "sync runs visible to admins" on public.pc_sync_runs for select using(public.has_role('admin'));
-- No insert/update policies on pc_*: only the service role (server-side sync) can write them.
create policy "vx demons readable" on public.vx_demons for select using(true);
create policy "vx demons admin write" on public.vx_demons for all using(public.has_role('admin')) with check(public.has_role('admin'));
create policy "vx moves readable" on public.vx_moves for select using(true);
create policy "vx moves admin write" on public.vx_moves for all using(public.has_role('admin')) with check(public.has_role('admin'));
create policy "vx overrides readable" on public.vx_overrides for select using(true);
create policy "vx overrides admin write" on public.vx_overrides for all using(public.has_role('admin')) with check(public.has_role('admin'));
