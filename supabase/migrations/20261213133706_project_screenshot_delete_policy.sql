drop policy if exists "Project owners delete preview screenshots" on storage.objects;
create policy "Project owners delete preview screenshots"
on storage.objects
for delete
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
