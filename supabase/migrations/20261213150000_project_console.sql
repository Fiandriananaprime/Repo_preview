-- Supabase application schema extensions for the project console.
-- Apply this through the Supabase SQL editor or the project's migration pipeline.

alter table if exists public.sandbox_sessions
  add column if not exists preview_port integer;

alter table if exists public.sandbox_sessions
  drop constraint if exists sandbox_sessions_status_check;

alter table if exists public.sandbox_sessions
  add constraint sandbox_sessions_status_check
  check (status in ('starting', 'running', 'stopping', 'stopped', 'failed', 'expired'));

create table if not exists public.project_environment_variables (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  encrypted_value text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_environment_variables_project_name_key unique (project_id, name),
  constraint project_environment_variables_name_format check (name ~ '^[A-Za-z_][A-Za-z0-9_]{0,63}$')
);

alter table public.project_environment_variables enable row level security;

drop policy if exists "Project owners manage environment variables" on public.project_environment_variables;
create policy "Project owners manage environment variables"
on public.project_environment_variables
for all
to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = auth.uid()
  )
);

create index if not exists project_environment_variables_project_id_idx
  on public.project_environment_variables(project_id);

comment on table public.project_environment_variables is
  'Encrypted project environment variables. Values are encrypted by the application with AES-256-GCM.';

alter table if exists public.sandbox_sessions
  add column if not exists terminal_token_encrypted text;

-- Distributed per-user rate limiting shared by all web instances.
create table if not exists public.api_rate_limits (
  user_id uuid not null,
  bucket text not null,
  request_count integer not null default 0,
  window_started_at timestamptz not null default now(),
  primary key (user_id, bucket)
);

alter table public.api_rate_limits enable row level security;

drop function if exists public.consume_rate_limit(text, integer, integer);

create or replace function public.consume_rate_limit(
  p_user_id uuid,
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
) returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_count integer;
begin
  if p_user_id is null
    or p_bucket is null
    or length(p_bucket) < 1
    or length(p_bucket) > 64
    or p_limit < 1
    or p_limit > 1000
    or p_window_seconds < 1
    or p_window_seconds > 86400 then
    return false;
  end if;

  insert into public.api_rate_limits (user_id, bucket, request_count, window_started_at)
  values (p_user_id, p_bucket, 1, now())
  on conflict (user_id, bucket) do update
    set request_count = case
      when api_rate_limits.window_started_at + make_interval(secs => p_window_seconds) <= now() then 1
      else api_rate_limits.request_count + 1
    end,
    window_started_at = case
      when api_rate_limits.window_started_at + make_interval(secs => p_window_seconds) <= now() then now()
      else api_rate_limits.window_started_at
    end
  returning request_count into v_count;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.consume_rate_limit(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(uuid, text, integer, integer) to service_role;


revoke all on function public.consume_rate_limit(text, integer, integer) from public;
grant execute on function public.consume_rate_limit(text, integer, integer) to authenticated;

-- GitHub App installation ownership. Private repository tokens are created on demand
-- and are never stored in the database.
create table if not exists public.github_app_installations (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  installation_id text not null unique,
  account_login text not null,
  account_type text not null default 'User',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.github_app_installations enable row level security;

drop policy if exists "Users manage their GitHub App installation" on public.github_app_installations;
create policy "Users manage their GitHub App installation"
on public.github_app_installations
for all
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

-- A project's additional branch / pull-request previews have independent lifecycles.
create table if not exists public.project_previews (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  preview_key text not null,
  source_ref text not null,
  source_type text not null default 'branch',
  sandbox_name text not null unique,
  preview_url text,
  preview_port integer,
  status text not null default 'stopped',
  expires_at timestamptz,
  terminal_token_encrypted text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_previews_source_type_check check (source_type in ('branch', 'pull_request')),
  constraint project_previews_key_unique unique (project_id, preview_key)
);

alter table public.project_previews enable row level security;

drop policy if exists "Project owners manage their previews" on public.project_previews;
create policy "Project owners manage their previews"
on public.project_previews
for all
to authenticated
using (
  owner_id = auth.uid()
  and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
)
with check (
  owner_id = auth.uid()
  and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
);

create index if not exists project_previews_project_updated_idx
  on public.project_previews(project_id, updated_at desc);
create index if not exists project_previews_owner_status_idx
  on public.project_previews(owner_id, status);

alter table if exists public.projects
  add column if not exists is_private boolean not null default false;
