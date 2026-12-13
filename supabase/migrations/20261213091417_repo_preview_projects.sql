-- Core Repo Preview ownership and Sandbox metadata tables.
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  repository_url text not null,
  repository_owner text not null,
  repository_name text not null,
  default_branch text not null default 'main',
  last_synced_sha text,
  thumbnail_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_owner_updated_idx
  on public.projects(owner_id, updated_at desc);

create table if not exists public.sandbox_sessions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  sandbox_name text not null unique,
  preview_url text,
  status text not null default 'stopped',
  started_at timestamptz,
  stopped_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists sandbox_sessions_project_status_idx
  on public.sandbox_sessions(project_id, status);
