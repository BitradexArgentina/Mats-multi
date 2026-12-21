-- Ronda 15 (Maty, 2026-12-14 06:46Z): tiendas y academias.

-- 2) Fotos por producto o servicio: las fija Mats por tienda (por defecto 2).
alter table public.businesses add column if not exists max_photos int not null default 2;

create or replace function public.guard_business_platform_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_platform_admin()
     and coalesce(current_setting('mats.internal', true), '') <> '1' and (
       new.plan is distinct from old.plan
    or new.tier is distinct from old.tier
    or new.status is distinct from old.status
    or new.features is distinct from old.features
    or new.slug is distinct from old.slug
    or new.active_until is distinct from old.active_until
    or new.max_items is distinct from old.max_items
    or new.max_staff is distinct from old.max_staff
    or new.max_courses is distinct from old.max_courses
    or new.max_photos is distinct from old.max_photos
    or new.extra_pros is distinct from old.extra_pros
    or new.paid_extra is distinct from old.paid_extra
    or new.buy_at is distinct from old.buy_at) then
    raise exception 'SOLO_PLATAFORMA';
  end if;
  return new;
end $$;

create or replace function public.guard_items_photos() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int;
begin
  if public.is_platform_admin() then return new; end if;
  select coalesce(max_photos, 2) into lim from public.businesses where id = new.business_id;
  if jsonb_array_length(coalesce(new.media, '[]'::jsonb)) > greatest(1, lim)
     and (tg_op = 'INSERT' or new.media is distinct from old.media) then
    raise exception 'LIMITE_FOTOS: %', lim;
  end if;
  return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'items_photos') then
    create trigger items_photos before insert or update of media on public.items for each row execute function public.guard_items_photos();
  end if;
end $$;
