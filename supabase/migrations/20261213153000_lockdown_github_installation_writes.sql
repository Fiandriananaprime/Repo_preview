-- Users may read their own linked installation, but only the trusted server
-- callback may create or change the installation mapping after OAuth verification.
drop policy if exists "Users manage their GitHub App installation" on public.github_app_installations;
drop policy if exists "Users read their GitHub App installation" on public.github_app_installations;

revoke all on public.github_app_installations from anon, authenticated;
grant select on public.github_app_installations to authenticated;
grant select, insert, update, delete on public.github_app_installations to service_role;

create policy "Users read their GitHub App installation"
on public.github_app_installations
for select
to authenticated
using (owner_id = (select auth.uid()));
