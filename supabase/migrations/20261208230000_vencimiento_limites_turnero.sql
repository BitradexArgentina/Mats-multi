-- Vencimiento automático, límites por tienda y turnero blindado (regla de Luciana, por negocio).

alter table public.businesses
  add column if not exists active_until timestamptz,
  add column if not exists max_items int,
  add column if not exists max_staff int not null default 1;

-- Una tienda está viva si está activa y no se le venció el plazo.
create or replace function public.biz_live(p_status text, p_until timestamptz) returns boolean
language sql stable as $$ select p_status = 'active' and (p_until is null or p_until > now()) $$;

alter policy "negocio: lectura pública" on public.businesses
  using (public.biz_live(status, active_until) or (select public.is_member(id)));
alter policy "items: lectura pública" on public.items
  using ((active and exists (select 1 from public.businesses b where b.id = business_id and public.biz_live(b.status, b.active_until)))
         or (select public.is_member(business_id)));

-- place_order y bk_busy: solo tiendas vivas.
do $$
declare s text; d text;
begin
  foreach s in array array['public.place_order(text,text,text,jsonb,jsonb)',
                           'public.bk_busy(text,timestamp with time zone,timestamp with time zone)'] loop
    d := pg_get_functiondef(s::regprocedure);
    d := replace(d, 'biz.status = ''active''', 'public.biz_live(biz.status, biz.active_until)');
    d := replace(d, 'and status = ''active''', 'and public.biz_live(status, active_until)');
    execute d;
  end loop;
end $$;

-- Límite de servicios que fija la plataforma.
create or replace function public.guard_items_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  select max_items into lim from public.businesses where id = new.business_id;
  if lim is not null then
    perform pg_advisory_xact_lock(hashtextextended('items:' || new.business_id::text, 0));
    select count(*) into n from public.items where business_id = new.business_id;
    if n >= lim then raise exception 'LIMITE_SERVICIOS: %', lim; end if;
  end if;
  return new;
end $$;
create trigger items_limit before insert on public.items
  for each row execute function public.guard_items_limit();

-- Límite de profesionales activos que fija la plataforma.
create or replace function public.guard_staff_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  if not new.active then return new; end if;
  if tg_op = 'UPDATE' and old.active then return new; end if;
  select max_staff into lim from public.businesses where id = new.business_id;
  perform pg_advisory_xact_lock(hashtextextended('staff:' || new.business_id::text, 0));
  select count(*) into n from public.staff where business_id = new.business_id and active and id <> new.id;
  if n >= coalesce(lim, 1) then raise exception 'LIMITE_PROFESIONALES: %', coalesce(lim, 1); end if;
  return new;
end $$;
create trigger staff_limit before insert or update of active on public.staff
  for each row execute function public.guard_staff_limit();

-- Turnero blindado (2ª capa, la 1ª es la restricción de exclusión por profesional):
--  * todo debe ser del mismo negocio (servicio, profesional y pedido);
--  * dos turnos activos que se pisan solo conviven si los dos tienen profesional y son distintos;
--    un turno sin profesional o un bloqueo general choca con todos los del negocio;
--  * candado por negocio para que dos reservas simultáneas no pasen a la vez;
--  * si el turnero de la tienda está apagado, no entran reservas nuevas.
create or replace function public.bk_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare hit uuid;
begin
  if new.item_id is not null and not exists (select 1 from public.items where id = new.item_id and business_id = new.business_id) then
    raise exception 'SERVICIO_DE_OTRO_NEGOCIO';
  end if;
  if new.staff_id is not null and not exists (select 1 from public.staff where id = new.staff_id and business_id = new.business_id) then
    raise exception 'PROFESIONAL_DE_OTRO_NEGOCIO';
  end if;
  if new.order_id is not null and not exists (select 1 from public.orders where id = new.order_id and business_id = new.business_id) then
    raise exception 'PEDIDO_DE_OTRO_NEGOCIO';
  end if;
  if tg_op = 'INSERT' and new.status <> 'bloqueado' and exists (
       select 1 from public.businesses where id = new.business_id and coalesce(features->>'turnero', 'true') = 'false') then
    raise exception 'TURNERO_DESACTIVADO';
  end if;
  if new.status not in ('pendiente', 'reservado', 'bloqueado') then return new; end if;
  if tg_op = 'UPDATE' and old.status = new.status and old.starts_at = new.starts_at and old.ends_at = new.ends_at
     and old.staff_id is not distinct from new.staff_id and old.business_id = new.business_id then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('bk:' || new.business_id::text, 0));
  select b.id into hit from public.bookings b
   where b.business_id = new.business_id and b.id <> new.id
     and b.status in ('pendiente', 'reservado', 'bloqueado')
     and b.starts_at < new.ends_at and b.ends_at > new.starts_at
     and (new.staff_id is null or b.staff_id is null or b.staff_id = new.staff_id)
   limit 1;
  if hit is not null then raise exception 'TURNO_OCUPADO' using errcode = '23P01'; end if;
  return new;
end $$;
create trigger bk_guard before insert or update of starts_at, ends_at, status, staff_id, business_id on public.bookings
  for each row execute function public.bk_guard();
revoke all on function public.bk_guard() from public, anon, authenticated;

-- Vencimiento automático: cada 10 minutos pausa las tiendas vencidas (no borra nada).
create extension if not exists pg_cron;
select cron.schedule('mats-vencimientos', '*/10 * * * *',
  $$update public.businesses set status = 'suspended' where status = 'active' and active_until is not null and active_until <= now()$$);

-- Solo la plataforma cambia vencimiento y límites (el dueño no puede extenderse el plan).
create or replace function public.guard_business_platform_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Sin usuario (SQL del dueño de la base) se permite; un usuario logueado que no es de la plataforma, no.
  if auth.uid() is not null and not public.is_platform_admin() and (
       new.plan is distinct from old.plan
    or new.status is distinct from old.status
    or new.features is distinct from old.features
    or new.slug is distinct from old.slug
    or new.active_until is distinct from old.active_until
    or new.max_items is distinct from old.max_items
    or new.max_staff is distinct from old.max_staff) then
    raise exception 'SOLO_PLATAFORMA';
  end if;
  return new;
end $$;

-- Profesional fijo por servicio (como Luciana: cada servicio tiene su "pro").
alter table public.items add column if not exists staff_id uuid references public.staff (id) on delete set null;

create or replace function public.guard_item_staff() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.staff_id is not null and not exists (select 1 from public.staff where id = new.staff_id and business_id = new.business_id) then
    raise exception 'PROFESIONAL_DE_OTRO_NEGOCIO';
  end if;
  return new;
end $$;
create trigger items_staff before insert or update of staff_id, business_id on public.items
  for each row execute function public.guard_item_staff();
revoke all on function public.guard_item_staff() from public, anon, authenticated;

-- place_order: el profesional sale del servicio (items.staff_id), nunca del navegador.
do $do$
declare d text;
begin
  d := pg_get_functiondef('public.place_order(text,text,text,jsonb,jsonb)'::regprocedure);
  d := replace(d, $r$      v_staff := nullif(it->>'staff', '')::uuid;
      if v_staff is not null and not exists (
        select 1 from public.staff st join public.staff_items si on si.staff_id = st.id
        where st.id = v_staff and st.business_id = biz.id and st.active and si.item_id = pr.id) then
        raise exception 'PROFESIONAL_INVALIDO: %', pr.name;
      end if;$r$, $r$      -- Profesional fijo del servicio; si está inactivo o no tiene, agenda general (choca con todos).
      v_staff := null;
      select st.id into v_staff from public.staff st
       where st.id = pr.staff_id and st.business_id = biz.id and st.active;$r$);
  if position('pr.staff_id' in d) = 0 then raise exception 'NO_SE_PUDO_PARCHEAR_PLACE_ORDER'; end if;
  execute d;
end $do$;

-- Tienda nueva con contenido de muestra de Mats: logo blanco, banner y 4 servicios de estética.
-- Respeta el máximo de servicios de la tienda y no pisa nada que ya tenga.
create or replace function public.platform_seed_business(p_business uuid)
returns void language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  update public.businesses
     set brand = jsonb_build_object('logo', '/brand/mats-logo-white.png', 'cover', '/brand/mats-banner.webp', 'primary', '#d4aa55',
                                    'welcome', 'Belleza y bienestar. Reservá tu turno online en minutos.')
                 || (select coalesce(jsonb_object_agg(e.k, e.v), '{}'::jsonb)
                       from jsonb_each(coalesce(brand, '{}'::jsonb)) e(k, v) where e.v <> '""'::jsonb)
   where id = p_business;
  if exists (select 1 from public.items where business_id = p_business) then return; end if;
  select max_items into lim from public.businesses where id = p_business;
  n := least(4, coalesce(lim, 4));
  insert into public.items (business_id, kind, name, category, short, descr, price, duration_min, sort)
  select p_business, 'service', x.name, x.cat, x.short, x.descr, x.price, x.dur, x.ord
    from (values
      (1, 'Lifting de pestañas', 'Pestañas', 'Curvatura natural que dura semanas', 'Eleva y curva tus pestañas naturales sin extensiones.
## Qué incluye
Lifting, tinte y nutrición.
## Cuidados después
No mojar ni maquillar las pestañas por 24 horas.', 18000, 60),
      (2, 'Perfilado de cejas', 'Cejas', 'Diseño según la forma de tu rostro', 'Diseño y perfilado con pinza y cera para una mirada prolija.
## Qué incluye
Visagismo, perfilado y retoque.', 12000, 45),
      (3, 'Esmaltado semipermanente', 'Uñas', 'Brillo y color que dura hasta 3 semanas', 'Manos prolijas con esmaltado de larga duración.
## Qué incluye
Limado, cutículas y esmaltado semipermanente.', 15000, 60),
      (4, 'Limpieza facial profunda', 'Piel', 'Piel limpia, luminosa y renovada', 'Limpieza con extracción, exfoliación y máscara según tu tipo de piel.
## Antes del turno
Venir sin maquillaje.', 25000, 75)
    ) as x(ord, name, cat, short, descr, price, dur)
   where x.ord <= n
   order by x.ord;
end $$;
revoke all on function public.platform_seed_business(uuid) from public, anon;
grant execute on function public.platform_seed_business(uuid) to authenticated;
