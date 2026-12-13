-- Enable row-level security and grant only the authenticated operations
-- required by the application. Every policy is scoped through project ownership.
alter table public.projects enable row level security;
alter table public.sandbox_sessions enable row level security;

grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.sandbox_sessions to authenticated;

drop policy if exists "Owners can create their projects" on public.projects;
create policy "Owners can create their projects"
on public.projects for insert to authenticated
with check ((select auth.uid()) = owner_id);

drop policy if exists "Owners can read their projects" on public.projects;
create policy "Owners can read their projects"
on public.projects for select to authenticated
using ((select auth.uid()) = owner_id);

drop policy if exists "Owners can update their projects" on public.projects;
create policy "Owners can update their projects"
on public.projects for update to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

drop policy if exists "Owners can delete their projects" on public.projects;
create policy "Owners can delete their projects"
on public.projects for delete to authenticated
using ((select auth.uid()) = owner_id);

drop policy if exists "Owners can create their sandbox sessions" on public.sandbox_sessions;
create policy "Owners can create their sandbox sessions"
on public.sandbox_sessions for insert to authenticated
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = (select auth.uid())
  )
);

drop policy if exists "Owners can read their sandbox sessions" on public.sandbox_sessions;
create policy "Owners can read their sandbox sessions"
on public.sandbox_sessions for select to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = (select auth.uid())
  )
);

drop policy if exists "Owners can update their sandbox sessions" on public.sandbox_sessions;
create policy "Owners can update their sandbox sessions"
on public.sandbox_sessions for update to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = (select auth.uid())
  )
);

drop policy if exists "Owners can delete their sandbox sessions" on public.sandbox_sessions;
create policy "Owners can delete their sandbox sessions"
on public.sandbox_sessions for delete to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = (select auth.uid())
  )
);
