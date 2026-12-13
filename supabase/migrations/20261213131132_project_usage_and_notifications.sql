-- Usage telemetry and in-app project notifications.
alter table public.project_previews
  add column if not exists started_at timestamptz,
  add column if not exists stopped_at timestamptz,
  add column if not exists last_activity_at timestamptz;

create table if not exists public.preview_usage_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  preview_id uuid,
  preview_kind text not null check (preview_kind in ('main', 'branch')),
  event_type text not null check (event_type in ('started', 'stopped', 'expired', 'failed')),
  vcpus integer not null default 1 check (vcpus between 1 and 8),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  occurred_at timestamptz not null default now()
);

alter table public.preview_usage_events enable row level security;

drop policy if exists "Project owners read usage events" on public.preview_usage_events;
create policy "Project owners read usage events"
on public.preview_usage_events
for select
to authenticated
using (owner_id = (select auth.uid()));

drop policy if exists "Project owners insert usage events" on public.preview_usage_events;
create policy "Project owners insert usage events"
on public.preview_usage_events
for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
);

create index if not exists preview_usage_events_owner_time_idx
  on public.preview_usage_events(owner_id, occurred_at desc);

create index if not exists preview_usage_events_project_time_idx
  on public.preview_usage_events(project_id, occurred_at desc);

create table if not exists public.project_notifications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  preview_id uuid,
  notification_type text not null check (notification_type in ('preview_started', 'preview_stopped', 'preview_expired', 'preview_failed', 'sync_completed', 'sync_failed', 'system')),
  title text not null check (char_length(title) between 1 and 120),
  message text not null check (char_length(message) between 1 and 500),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.project_notifications enable row level security;

drop policy if exists "Users read own notifications" on public.project_notifications;
create policy "Users read own notifications"
on public.project_notifications
for select
to authenticated
using (owner_id = (select auth.uid()));

drop policy if exists "Users update own notifications" on public.project_notifications;
create policy "Users update own notifications"
on public.project_notifications
for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

drop policy if exists "Users insert own notifications" on public.project_notifications;
create policy "Users insert own notifications"
on public.project_notifications
for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and (
    project_id is null
    or exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
  )
);

create index if not exists project_notifications_owner_created_idx
  on public.project_notifications(owner_id, created_at desc);

create index if not exists project_notifications_owner_unread_idx
  on public.project_notifications(owner_id, created_at desc)
  where read_at is null;
