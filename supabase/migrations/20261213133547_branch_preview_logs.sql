create table if not exists public.branch_preview_logs (
  preview_id uuid primary key references public.project_previews(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  logs text not null default '',
  updated_at timestamptz not null default now(),
  constraint branch_preview_logs_size_check check (octet_length(logs) <= 200000)
);

alter table public.branch_preview_logs enable row level security;

drop policy if exists "Project owners read branch preview logs" on public.branch_preview_logs;
create policy "Project owners read branch preview logs"
on public.branch_preview_logs
for select to authenticated
using (
  owner_id = (select auth.uid())
  and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
);

drop policy if exists "Project owners create branch preview logs" on public.branch_preview_logs;
create policy "Project owners create branch preview logs"
on public.branch_preview_logs
for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
  and exists (select 1 from public.project_previews pp where pp.id = preview_id and pp.project_id = project_id and pp.owner_id = (select auth.uid()))
);

drop policy if exists "Project owners update branch preview logs" on public.branch_preview_logs;
create policy "Project owners update branch preview logs"
on public.branch_preview_logs
for update to authenticated
using (
  owner_id = (select auth.uid())
  and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
  and exists (select 1 from public.project_previews pp where pp.id = preview_id and pp.project_id = project_id and pp.owner_id = (select auth.uid()))
)
with check (
  owner_id = (select auth.uid())
  and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
  and exists (select 1 from public.project_previews pp where pp.id = preview_id and pp.project_id = project_id and pp.owner_id = (select auth.uid()))
);

create index if not exists branch_preview_logs_project_updated_idx
  on public.branch_preview_logs(project_id, updated_at desc);
