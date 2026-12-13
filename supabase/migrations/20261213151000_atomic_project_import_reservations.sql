-- Serialize project imports so concurrent requests cannot exceed the
-- per-account project cap.
create table if not exists public.project_import_reservations (
  reservation_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null unique,
  expires_at timestamptz not null default (now() + interval '3 minutes'),
  created_at timestamptz not null default now()
);

create index if not exists project_import_reservations_user_expiry_idx
  on public.project_import_reservations(user_id, expires_at);

alter table public.project_import_reservations enable row level security;
revoke all on public.project_import_reservations from anon, authenticated;

create or replace function public.reserve_project_import_slot(p_project_id uuid, p_limit integer)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_count integer;
  v_reservation_id uuid;
begin
  if v_user_id is null or p_project_id is null or p_limit is null or p_limit < 1 or p_limit > 3 then
    return null;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));
  delete from public.project_import_reservations
  where user_id = v_user_id and expires_at <= now();

  select
    (select count(*) from public.projects p where p.owner_id = v_user_id)
    +
    (select count(*) from public.project_import_reservations r
      where r.user_id = v_user_id and r.expires_at > now())
  into v_count;

  if v_count >= p_limit then
    return null;
  end if;

  insert into public.project_import_reservations(user_id, project_id)
  values (v_user_id, p_project_id)
  returning reservation_id into v_reservation_id;

  return v_reservation_id;
end;
$$;

create or replace function public.release_project_import_slot(p_reservation_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or p_reservation_id is null then
    return;
  end if;

  delete from public.project_import_reservations
  where reservation_id = p_reservation_id and user_id = auth.uid();
end;
$$;

revoke all on function public.reserve_project_import_slot(uuid, integer) from public, anon;
revoke all on function public.release_project_import_slot(uuid) from public, anon;
grant execute on function public.reserve_project_import_slot(uuid, integer) to authenticated;
grant execute on function public.release_project_import_slot(uuid) to authenticated;
