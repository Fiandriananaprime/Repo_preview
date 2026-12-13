-- Keep auth.uid() behind scalar subqueries so Postgres can evaluate it
-- once per statement instead of once per candidate row.
drop policy if exists "Project owners manage environment variables" on public.project_environment_variables;
create policy "Project owners manage environment variables"
on public.project_environment_variables
for all to authenticated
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

drop policy if exists "Users manage their GitHub App installation" on public.github_app_installations;
create policy "Users manage their GitHub App installation"
on public.github_app_installations
for all to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

drop policy if exists "Project owners manage their previews" on public.project_previews;
create policy "Project owners manage their previews"
on public.project_previews
for all to authenticated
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
