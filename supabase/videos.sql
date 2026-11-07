-- Videoer til øvelser: alle kan se dem, kun træneren kan uploade og slette
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exercise-videos', 'exercise-videos', true, 52428800, array['video/mp4','video/quicktime','video/webm','video/x-m4v','video/3gpp'])
on conflict (id) do update set public = true, file_size_limit = 52428800, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "trainer_video_insert" on storage.objects;
drop policy if exists "trainer_video_update" on storage.objects;
drop policy if exists "trainer_video_delete" on storage.objects;
create policy "trainer_video_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'exercise-videos' and public.is_trainer());
create policy "trainer_video_update" on storage.objects for update to authenticated
  using (bucket_id = 'exercise-videos' and public.is_trainer());
create policy "trainer_video_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'exercise-videos' and public.is_trainer());
