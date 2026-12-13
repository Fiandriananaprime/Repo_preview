create table if not exists public.project_preview_logs (
  project_id uuid primary key references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  logs text not null default '',
  updated_at timestamptz not null default now(),
  constraint project_preview_logs_size_check check (octet_length(logs) <= 200000)
);

alter table public.project_preview_logs enable row level security;

drop policy if exists "Project owners read preview logs" on public.project_preview_logs;
create policy "Project owners read preview logs"
on public.project_preview_logs
for select
to authenticated
using (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = (select auth.uid())
  )
);

drop policy if exists "Project owners create preview logs" on public.project_preview_logs;
create policy "Project owners create preview logs"
on public.project_preview_logs
for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = (select auth.uid())
  )
);

drop policy if exists "Project owners update preview logs" on public.project_preview_logs;
create policy "Project owners update preview logs"
on public.project_preview_logs
for update
to authenticated
using (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = (select auth.uid())
  )
)
with check (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = (select auth.uid())
  )
);

create index if not exists project_preview_logs_owner_updated_idx
  on public.project_preview_logs(owner_id, updated_at desc);
