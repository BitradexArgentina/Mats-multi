-- Ronda 35 (2026-12-21): «Cargar con una foto». Se puede correr más de una vez.
-- Cuenta las lecturas de fotos de listas de precios: máximo 10 por tienda por día (hora de Argentina).

create table if not exists public.photo_reads (
  business_id uuid not null references public.businesses(id) on delete cascade,
  day date not null,
  n int not null default 0,
  primary key (business_id, day)
);
alter table public.photo_reads enable row level security;
-- Sin políticas: nadie la lee ni escribe directo; solo la función de abajo.

-- Suma una lectura si quedan (devuelve cuántas quedan, o -1 si ya no hay). Solo miembros de la tienda o Mats.
create or replace function public.photo_read_take(p_business uuid)
returns int language plpgsql security definer set search_path to '' as $function$
declare d date := (now() at time zone 'America/Argentina/Buenos_Aires')::date; v int;
begin
  if auth.uid() is null or not public.is_member(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  insert into public.photo_reads as r (business_id, day, n) values (p_business, d, 1)
  on conflict (business_id, day) do update set n = r.n + 1 where r.n < 10
  returning n into v;
  if v is null then return -1; end if;
  return 10 - v;
end $function$;
revoke all on function public.photo_read_take(uuid) from public, anon;
grant execute on function public.photo_read_take(uuid) to authenticated;
