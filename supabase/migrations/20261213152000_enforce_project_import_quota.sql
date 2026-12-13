-- Enforce the early-access project cap at the database boundary as well,
-- so authenticated clients cannot bypass the API reservation workflow with
-- direct PostgREST inserts.
create or replace function public.enforce_project_import_reservation()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_project_count integer;
  v_reservation_count integer;
  v_reservation_id uuid;
begin
  if v_user_id is null or new.owner_id <> v_user_id then
    raise exception 'Project creation requires an authenticated owner reservation';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));

  delete from public.project_import_reservations
  where user_id = v_user_id and expires_at <= now();

  select count(*) into v_project_count
  from public.projects p where p.owner_id = v_user_id;

  select count(*) into v_reservation_count
  from public.project_import_reservations r
  where r.user_id = v_user_id and r.expires_at > now();

  if v_reservation_count < 1 or v_project_count + v_reservation_count > 3 then
    raise exception 'Project quota exceeded or import reservation missing';
  end if;

  select r.reservation_id into v_reservation_id
  from public.project_import_reservations r
  where r.user_id = v_user_id and r.expires_at > now()
  order by r.created_at
  limit 1
  for update;

  delete from public.project_import_reservations
  where reservation_id = v_reservation_id and user_id = v_user_id;

  return new;
end;
$$;

drop trigger if exists enforce_project_import_reservation on public.projects;
create trigger enforce_project_import_reservation
before insert on public.projects
for each row execute function public.enforce_project_import_reservation();

revoke all on function public.enforce_project_import_reservation() from public, anon, authenticated;

-- Never let a caller raise the application cap through the RPC argument.
create or replace function public.reserve_project_import_slot(p_limit integer)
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
  if v_user_id is null or p_limit is null or p_limit < 1 or p_limit > 3 then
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

  insert into public.project_import_reservations(user_id)
  values (v_user_id)
  returning reservation_id into v_reservation_id;

  return v_reservation_id;
end;
$$;

revoke all on function public.reserve_project_import_slot(integer) from public, anon;
grant execute on function public.reserve_project_import_slot(integer) to authenticated;
