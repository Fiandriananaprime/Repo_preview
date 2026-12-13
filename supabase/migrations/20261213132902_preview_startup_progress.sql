alter table public.sandbox_sessions
  add column if not exists startup_stage text;

alter table public.sandbox_sessions
  drop constraint if exists sandbox_sessions_startup_stage_check;

alter table public.sandbox_sessions
  add constraint sandbox_sessions_startup_stage_check
  check (startup_stage is null or startup_stage in ('preparing', 'installing', 'starting', 'checking'));
