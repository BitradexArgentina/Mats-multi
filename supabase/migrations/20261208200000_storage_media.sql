-- Fotos de cada negocio (logo, portada y fotos de servicios). Público para leer;
-- solo el equipo del negocio sube o borra, y solo dentro de su carpeta <business_id>/.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.media_business(p_name text) returns uuid
language sql immutable as $$
  select case when split_part(p_name, '/', 1) ~ '^[0-9a-f-]{36}$' then split_part(p_name, '/', 1)::uuid end
$$;

drop policy if exists "media: equipo sube" on storage.objects;
create policy "media: equipo sube" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (public.is_member(public.media_business(name)) or public.is_platform_admin()));

drop policy if exists "media: equipo actualiza" on storage.objects;
create policy "media: equipo actualiza" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (public.is_member(public.media_business(name)) or public.is_platform_admin()));

drop policy if exists "media: equipo borra" on storage.objects;
create policy "media: equipo borra" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (public.is_member(public.media_business(name)) or public.is_platform_admin()));
