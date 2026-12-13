-- Atomic per-user preview reservations prevent concurrent requests from
-- bypassing the active-preview quota across main and branch previews.

create table if not exists public.preview_start_reservations (
  reservation_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '2 minutes'),
  created_at timestamptz not null default now()
);

create index if not exists preview_start_reservations_user_expiry_idx
  on public.preview_start_reservations(user_id, expires_at);

alter table public.preview_start_reservations enable row level security;
revoke all on public.preview_start_reservations from anon, authenticated;

create or replace function public.reserve_preview_slot(p_limit integer)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_active_count integer;
  v_reservation_id uuid;
begin
  if v_user_id is null or p_limit is null or p_limit < 1 or p_limit > 100 then
    return null;
  end if;

  -- Serialize reservations for one user while allowing different users in parallel.
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));

  delete from public.preview_start_reservations
  where user_id = v_user_id and expires_at <= now();

  select
    (select count(*) from public.sandbox_sessions ss
      join public.projects p on p.id = ss.project_id
      where p.owner_id = v_user_id
        and (ss.status = 'starting' or (ss.status = 'running' and (ss.expires_at is null or ss.expires_at > now()))))
    +
    (select count(*) from public.project_previews pp
      where pp.owner_id = v_user_id
        and (pp.status = 'starting' or (pp.status = 'running' and (pp.expires_at is null or pp.expires_at > now()))))
    +
    (select count(*) from public.preview_start_reservations r
      where r.user_id = v_user_id and r.expires_at > now())
  into v_active_count;

  if v_active_count >= p_limit then
    return null;
  end if;

  insert into public.preview_start_reservations(user_id)
  values (v_user_id)
  returning reservation_id into v_reservation_id;

  return v_reservation_id;
end;
$$;

create or replace function public.release_preview_slot(p_reservation_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or p_reservation_id is null then
    return;
  end if;

  delete from public.preview_start_reservations
  where reservation_id = p_reservation_id and user_id = auth.uid();
end;
$$;

revoke all on function public.reserve_preview_slot(integer) from public, anon;
revoke all on function public.release_preview_slot(uuid) from public, anon;
grant execute on function public.reserve_preview_slot(integer) to authenticated;
grant execute on function public.release_preview_slot(uuid) to authenticated;
