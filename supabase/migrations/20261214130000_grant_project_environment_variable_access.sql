-- Allow authenticated project owners to use environment variables.
-- Row-level security continues to restrict every operation to the project owner.
grant select, insert, update, delete on table public.project_environment_variables to authenticated;
