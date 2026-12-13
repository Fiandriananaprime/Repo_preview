-- Supabase application schema extensions for the project console.
-- Apply this through the Supabase SQL editor or the project's migration pipeline.

alter table if exists public.sandbox_sessions
  add column if not exists preview_port integer;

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
