insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('project-screenshots', 'project-screenshots', false, 4194304, array['image/png']::text[])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Project owners read preview screenshots" on storage.objects;
create policy "Project owners read preview screenshots"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'project-screenshots'
  and exists (
    select 1
    from public.projects p
    where p.id::text = (storage.foldername(name))[1]
      and p.owner_id = (select auth.uid())
  )
);

drop policy if exists "Project owners upload preview screenshots" on storage.objects;
create policy "Project owners upload preview screenshots"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'project-screenshots'
  and exists (
    select 1
    from public.projects p
    where p.id::text = (storage.foldername(name))[1]
      and p.owner_id = (select auth.uid())
  )
);

drop policy if exists "Project owners replace preview screenshots" on storage.objects;
create policy "Project owners replace preview screenshots"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'project-screenshots'
  and exists (
    select 1
    from public.projects p
    where p.id::text = (storage.foldername(name))[1]
      and p.owner_id = (select auth.uid())
  )
)
with check (
  bucket_id = 'project-screenshots'
  and exists (
    select 1
    from public.projects p
    where p.id::text = (storage.foldername(name))[1]
      and p.owner_id = (select auth.uid())
  )
);
