-- Ronda 36: plan «gratis» sin vencimiento (distinto de la Prueba), topes, paso automático al vencer
-- la Prueba y regla de tiendas sin uso. Una sola migración, se puede volver a correr.

-- ───────── Columnas y tabla ─────────
alter table public.platform_cfg add column if not exists gratis jsonb not null default '{}'::jsonb;
-- gratis: {at, items:[], staff:[], owners:{item:staff}, mpauto, mp, wake, idle_at}. Lo que se ocultó al pasar a Gratis, para devolverlo al pagar.
alter table public.businesses add column if not exists gratis jsonb;

alter table public.businesses drop constraint if exists businesses_plan_check;
alter table public.businesses add constraint businesses_plan_check check (plan in ('free', 'pro', 'gratis'));

-- Mails por tienda y por mes (solo se cuentan los de tiendas Gratis).
create table if not exists public.mail_biz (
  business_id uuid not null references public.businesses(id) on delete cascade,
  month date not null,
  n int not null default 0,
  primary key (business_id, month)
);
alter table public.mail_biz enable row level security;

-- ───────── Configuración (Panel maestro → Planes → Gratis) ─────────
create or replace function public.gratis_cfg() returns jsonb
language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object(
    'on', true, 'label', 'Gratis', 'hint', 'Para empezar a recibir turnos online sin pagar.',
    'pros', 1, 'max_turnos', 30, 'max_items', 10, 'photos', 2, 'mails', 90,
    'max_shops', 50, 'day_cap', 200, 'd1', 30, 'd2', 45, 'd3', 60, 'd4', 90)
    || coalesce((select gratis from public.platform_cfg where id = 1), '{}'::jsonb)
$function$;

-- Lo mismo más si hoy hay lugar para una tienda Gratis nueva (lo lee la página de ventas).
create or replace function public.gratis_offer() returns jsonb
language sql stable security definer set search_path to 'public' as $function$
  select g.c || jsonb_build_object('open', (g.c ->> 'on')::boolean
           and (select count(*) from public.businesses where plan = 'gratis' and status = 'active') < (g.c ->> 'max_shops')::int)
    from (select public.gratis_cfg() c) g
$function$;

-- Funciones de fábrica del plan (después las cambia Mats). No pisa lo que ya esté guardado.
update public.platform_cfg
   set plans = coalesce(plans, '{}'::jsonb) || jsonb_build_object('gratis', '["turnero","fotos","avisos"]'::jsonb)
 where id = 1 and not (coalesce(plans, '{}'::jsonb) ? 'gratis');

create or replace function public.platform_set_gratis(p jsonb) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare k text; v jsonb := '{}'::jsonb; lim jsonb := '{"pros":[1,50],"max_turnos":[0,100000],"max_items":[0,5000],"photos":[1,8],"mails":[0,100000],"max_shops":[0,100000],"day_cap":[0,300],"d1":[7,365],"d2":[8,400],"d3":[15,500],"d4":[16,900]}';
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  if jsonb_typeof(p) <> 'object' then raise exception 'DATOS'; end if;
  for k in select jsonb_object_keys(lim) loop
    if p ? k then
      v := v || jsonb_build_object(k, greatest((lim -> k ->> 0)::int, least((lim -> k ->> 1)::int, coalesce(nullif(p ->> k, '')::int, 0))));
    end if;
  end loop;
  if p ? 'on' then v := v || jsonb_build_object('on', coalesce((p ->> 'on')::boolean, false)); end if;
  if coalesce(trim(p ->> 'label'), '') <> '' then v := v || jsonb_build_object('label', left(trim(p ->> 'label'), 30)); end if;
  if p ? 'hint' then v := v || jsonb_build_object('hint', left(trim(p ->> 'hint'), 110)); end if;
  v := public.gratis_cfg() || v;
  if (v ->> 'd1')::int >= (v ->> 'd2')::int or (v ->> 'd2')::int >= (v ->> 'd3')::int or (v ->> 'd3')::int >= (v ->> 'd4')::int then
    raise exception 'DIAS_EN_ORDEN';
  end if;
  update public.platform_cfg set gratis = v, updated_at = now() where id = 1;
end $function$;

-- ───────── Qué trae y qué topes tiene ─────────
create or replace function public.plan_key(biz businesses) returns text
language sql stable set search_path to '' as $function$
  select case when biz.plan in ('free', 'gratis') then biz.plan else coalesce(nullif(biz.tier, ''), 'pro') end
$function$;

create or replace function public.biz_max_items(p_biz uuid) returns integer
language sql stable security definer set search_path to 'public' as $function$
  select coalesce(b.max_items,
                  case when b.plan = 'gratis' then nullif((public.gratis_cfg() ->> 'max_items')::int, 0)
                       when coalesce(nullif(c.plan_meta->coalesce(nullif(b.tier, ''), 'pro')->>'max_items', '')::int, 0) > 0
                       then (c.plan_meta->coalesce(nullif(b.tier, ''), 'pro')->>'max_items')::int + greatest(coalesce(b.extra_items, 0), 0) end)
    from public.businesses b left join public.platform_cfg c on c.id = 1
   where b.id = p_biz
$function$;

create or replace function public.biz_max_staff(p_biz uuid) returns integer
language sql stable security definer set search_path to 'public' as $function$
  select case when b.plan = 'gratis' then greatest(1, (public.gratis_cfg() ->> 'pros')::int)
         else greatest(coalesce(b.max_staff, 1),
                  public.plan_pros(b.tier) + case when b.plan = 'free' then coalesce(b.extra_pros, 0)
                                                  else least(coalesce(b.extra_pros, 0), coalesce(b.paid_extra, 0)) end) end
    from public.businesses b where b.id = p_biz
$function$;

create or replace function public.guard_items_photos() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare lim int;
begin
  if public.is_platform_admin() then return new; end if;
  select case when plan = 'gratis' then (public.gratis_cfg() ->> 'photos')::int else coalesce(max_photos, 2) end
    into lim from public.businesses where id = new.business_id;
  if jsonb_array_length(coalesce(new.media, '[]'::jsonb)) > greatest(1, lim)
     and (tg_op = 'INSERT' or new.media is distinct from old.media) then
    raise exception 'LIMITE_FOTOS: %', lim;
  end if;
  return new;
end $function$;

-- Turnos usados en el mes (los creados este mes que no se cancelaron ni vencieron).
create or replace function public.biz_month_turnos(z businesses) returns integer
language sql stable security definer set search_path to 'public' as $function$
  select count(*)::int from public.bookings
   where business_id = z.id and status in ('pendiente', 'reservado', 'completado')
     and created_at >= date_trunc('month', now() at time zone coalesce(z.tz, 'America/Argentina/Buenos_Aires')) at time zone coalesce(z.tz, 'America/Argentina/Buenos_Aires')
$function$;

create or replace function public.bk_month_cap() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare z public.businesses%rowtype; lim int;
begin
  if new.status not in ('pendiente', 'reservado') then return new; end if;
  select * into z from public.businesses where id = new.business_id;
  lim := coalesce(case when z.plan = 'gratis' then (public.gratis_cfg() ->> 'max_turnos')::int
                       else nullif(public.plan_meta() -> public.plan_key(z) ->> 'max_turnos', '')::int end, 0);
  if lim <= 0 then return new; end if;
  -- De a una reserva por tienda: dos a la vez no pueden pasar el tope.
  perform pg_advisory_xact_lock(hashtextextended('turnos:' || z.id::text, 0));
  if public.biz_month_turnos(z) >= lim then raise exception 'LIMITE_TURNOS'; end if;
  return new;
end $function$;

-- ───────── Entrar y salir de Gratis (sirve para el vencimiento, el panel maestro y el pago) ─────────
create or replace function public.gratis_before() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.plan = 'gratis' then
    new.active_until := null;
    if tg_op = 'UPDATE' and old.plan <> 'gratis' then
      new.features := '{}'::jsonb; new.next_cfg := null; new.chg := null; new.buy_at := null;
      new.gratis := jsonb_build_object('at', now(), 'mpauto', coalesce((new.payments ->> 'mpauto')::boolean, false), 'mp', coalesce((new.payments ->> 'mp')::boolean, false));
      -- Sin Mercado Pago automático: queda el link manual si lo tenía cargado.
      if coalesce((new.payments ->> 'mpauto')::boolean, false) and not (coalesce(public.plan_defaults() -> 'gratis', '[]'::jsonb) ? 'mp_auto') then
        new.payments := new.payments || jsonb_build_object('mpauto', false, 'mp', coalesce((new.payments ->> 'mp')::boolean, false) and coalesce(new.payments ->> 'mplink', '') <> '');
      end if;
    elsif tg_op = 'INSERT' then
      new.gratis := coalesce(new.gratis, jsonb_build_object('at', now()));
    elsif old.status = 'suspended' and new.status = 'active' then
      -- Reabierta (por su dueño o por Mats): los días sin uso arrancan de cero.
      new.gratis := (coalesce(new.gratis, '{}'::jsonb) - 'idle_at') || jsonb_build_object('wake', now());
    end if;
  elsif tg_op = 'UPDATE' and old.plan = 'gratis' then
    if coalesce((old.gratis ->> 'mpauto')::boolean, false) then
      new.payments := new.payments || jsonb_build_object('mpauto', true, 'mp', coalesce((old.gratis ->> 'mp')::boolean, true));
    end if;
  end if;
  return new;
end $function$;

create or replace function public.gratis_after() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
declare lim int; pros int; hid uuid[]; hst uuid[]; own jsonb; keep uuid; r record;
begin
  if new.plan = 'gratis' and old.plan <> 'gratis' then
    perform set_config('mats.internal', '1', true);
    pros := public.biz_max_staff(new.id);
    select coalesce(array_agg(id), '{}') into hst from (select id from public.staff where business_id = new.id and active order by sort, created_at, id offset pros) x;
    select id into keep from public.staff where business_id = new.id and active order by sort, created_at, id limit 1;
    lim := public.biz_max_items(new.id);
    select coalesce(array_agg(id), '{}') into hid from (select id from public.items where business_id = new.id and active order by sort, created_at, id offset coalesce(lim, 100000)) x;
    -- Los servicios de quien se oculta pasan a quien queda (se devuelven al pagar).
    select coalesce(jsonb_object_agg(id, staff_id), '{}'::jsonb) into own from public.items where business_id = new.id and staff_id = any (hst);
    update public.items set staff_id = keep where business_id = new.id and staff_id = any (hst);
    update public.staff set active = false where id = any (hst);
    update public.items set active = false where id = any (hid);
    update public.businesses set gratis = gratis || jsonb_build_object('items', to_jsonb(hid), 'staff', to_jsonb(hst), 'owners', own) where id = new.id;
  elsif old.plan = 'gratis' and new.plan <> 'gratis' then
    perform set_config('mats.internal', '1', true);
    -- Se devuelve lo oculto hasta donde alcance el plan nuevo. Nunca frena el pago.
    for r in select x.v::uuid id from jsonb_array_elements_text(coalesce(old.gratis -> 'staff', '[]'::jsonb)) x(v) loop
      begin update public.staff set active = true where id = r.id and business_id = new.id;
      exception when others then exit; end;
    end loop;
    for r in select x.v::uuid id from jsonb_array_elements_text(coalesce(old.gratis -> 'items', '[]'::jsonb)) x(v) loop
      begin update public.items set active = true where id = r.id and business_id = new.id;
      exception when others then exit; end;
    end loop;
    update public.items i set staff_id = (e.value #>> '{}')::uuid
      from jsonb_each(coalesce(old.gratis -> 'owners', '{}'::jsonb)) e
     where i.id = e.key::uuid and i.business_id = new.id
       and exists (select 1 from public.staff s where s.id = (e.value #>> '{}')::uuid and s.business_id = new.id and s.active);
    update public.businesses set gratis = null where id = new.id;
  end if;
  return null;
end $function$;

create or replace trigger zz_gratis_before before insert or update on public.businesses for each row execute function public.gratis_before();
create or replace trigger zz_gratis_after after update of plan on public.businesses for each row execute function public.gratis_after();

-- El dueño no puede tocar la columna nueva.
create or replace function public.guard_business_platform_fields() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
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
    or new.extra_items is distinct from old.extra_items
    or new.max_staff is distinct from old.max_staff
    or new.max_courses is distinct from old.max_courses
    or new.extra_courses is distinct from old.extra_courses
    or new.max_photos is distinct from old.max_photos
    or new.extra_pros is distinct from old.extra_pros
    or new.paid_extra is distinct from old.paid_extra
    or new.next_cfg is distinct from old.next_cfg
    or new.chg is distinct from old.chg
    or new.gratis is distinct from old.gratis
    or new.buy_at is distinct from old.buy_at) then
    raise exception 'SOLO_PLATAFORMA';
  end if;
  return new;
end $function$;

-- ───────── Vencimientos ─────────
-- Prueba vencida (con sus días de espera) → Gratis, si el plan está prendido y hay lugar. Las pruebas de
-- solo academia, las compras sin pagar y los planes pagos vencidos se pausan como siempre.
create or replace function public.expire_businesses() returns void
language plpgsql security definer set search_path to 'public' as $function$
declare g jsonb := public.gratis_cfg(); r record; n int;
begin
  perform set_config('mats.internal', '1', true);
  select count(*) into n from public.businesses where plan = 'gratis' and status = 'active';
  for r in select id, plan, tier, buy_at from public.businesses
            where status = 'active' and active_until is not null and active_until + make_interval(days => public.grace_days()) <= now()
            order by active_until for update skip locked
  loop
    if r.plan = 'free' and r.buy_at is null and coalesce(r.tier, '') <> 'academia' and (g ->> 'on')::boolean and n < (g ->> 'max_shops')::int then
      begin
        update public.businesses set plan = 'gratis' where id = r.id;
        n := n + 1;
        continue;
      exception when others then raise warning 'gratis %: %', r.id, sqlerrm;
      end;
    end if;
    update public.businesses set status = 'suspended' where id = r.id;
  end loop;
end $function$;
select cron.schedule('mats-vencimientos', '*/10 * * * *', 'select public.expire_businesses()');

-- ───────── Pago del plan desde Gratis ─────────
create or replace function public.abono_set_tier(p_business uuid, p_tier text) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare b public.businesses%rowtype;
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  if not (public.plan_meta() ? p_tier) then raise exception 'PLAN'; end if;
  select * into b from public.businesses where id = p_business;
  if b.plan = 'pro' and public.biz_live(b.status, b.active_until) and not public.is_platform_admin() then raise exception 'HABLAR_CON_MATS'; end if;
  perform set_config('mats.internal', '1', true);
  update public.businesses set tier = p_tier where id = p_business;
end $function$;

create or replace function public.abono_set_courses(p_business uuid, p_n integer) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare b public.businesses%rowtype;
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  if p_n is null or p_n < 0 or p_n > 50 then raise exception 'CANTIDAD'; end if;
  select * into b from public.businesses where id = p_business;
  if b.plan = 'pro' and public.biz_live(b.status, b.active_until) and not public.is_platform_admin() then raise exception 'USAR_CAMBIO'; end if;
  perform set_config('mats.internal', '1', true);
  update public.businesses set extra_courses = p_n where id = p_business;
end $function$;

create or replace function public.abono_change_quote(p_business uuid, p_tier text, p_extra integer, p_courses integer) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare b public.businesses%rowtype; c public.platform_cfg%rowtype; v_cur numeric; v_new numeric; v_days numeric; v_amt numeric;
begin
  if not public.is_member(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  if not (public.plan_meta() ? coalesce(p_tier, '')) then raise exception 'PLAN'; end if;
  select * into b from public.businesses where id = p_business;
  select * into c from public.platform_cfg where id = 1;
  v_cur := public.abono_price_now(p_business);
  v_new := public.abono_price_for(p_business, p_tier, greatest(coalesce(p_extra, 0), 0), greatest(coalesce(p_courses, 0), 0));
  v_days := greatest(0, ceil(extract(epoch from (coalesce(b.active_until, now()) - now())) / 86400));
  v_amt := greatest(0, round((v_new - v_cur) * least(v_days, 400) / greatest(c.plan_days, 1)));
  return jsonb_build_object('cur', v_cur, 'new', v_new, 'days', v_days, 'now', v_amt,
    'tnow', round(v_amt * (100 - coalesce(c.transfer_pct, 0)) / 100),
    'down', v_new < v_cur, 'same', v_new = v_cur, 'until', b.active_until,
    'paid', b.plan = 'pro' and public.biz_live(b.status, b.active_until));
end $function$;

create or replace function public.abono_change_req(p_business uuid, p_tier text, p_extra integer, p_courses integer) returns jsonb
language plpgsql security definer set search_path to 'public' as $function$
declare b public.businesses%rowtype; q jsonb; v_cfg jsonb; v_extra int := greatest(0, least(50, coalesce(p_extra, 0))); v_courses int := greatest(0, least(50, coalesce(p_courses, 0)));
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  select * into b from public.businesses where id = p_business for update;
  if b.plan <> 'pro' or not public.biz_live(b.status, b.active_until) then raise exception 'SIN_PLAN_ACTIVO'; end if;
  if coalesce((public.plan_meta() -> p_tier ->> 'extra_off')::boolean, false) then v_extra := 0; end if;
  if coalesce(nullif(public.plan_meta() -> p_tier ->> 'pro_price', '')::numeric, 0) <= 0 then v_extra := 0; end if;
  q := public.abono_change_quote(p_business, p_tier, v_extra, v_courses);
  v_cfg := jsonb_build_object('tier', p_tier, 'extra', v_extra, 'courses', v_courses);
  perform set_config('mats.internal', '1', true);
  if (q ->> 'down')::boolean then
    update public.businesses set next_cfg = case when p_tier = b.tier and v_extra = coalesce(b.extra_pros, 0) and v_courses = coalesce(b.extra_courses, 0) then null else v_cfg end, chg = null
     where id = p_business;
    return jsonb_build_object('ok', true, 'mode', 'scheduled', 'until', b.active_until);
  end if;
  if (q ->> 'now')::numeric <= 0 then
    perform public.abono_change_apply(p_business, v_cfg);
    return jsonb_build_object('ok', true, 'mode', 'applied');
  end if;
  update public.businesses set chg = v_cfg || jsonb_build_object('amount', (q ->> 'now')::numeric, 'at', now()) where id = p_business;
  return jsonb_build_object('ok', true, 'mode', 'pay', 'amount', (q ->> 'now')::numeric, 'tamount', (q ->> 'tnow')::numeric);
end $function$;

-- ───────── Mails ─────────
-- Cuenta el mail de una tienda. Las Gratis tienen tope por mes y frenan cuando el día llega a day_cap,
-- para dejar lugar a las que pagan. Las demás siguen igual que con mail_take.
create or replace function public.mail_take_biz(p_slug text, p_kind text, p_prio boolean default true) returns boolean
language plpgsql security definer set search_path to 'public' as $function$
declare b record; g jsonb; m date := date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires')::date; n0 int; d0 int;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'NO_AUTORIZADO'; end if;
  select id, plan into b from public.businesses where slug = p_slug;
  if b.plan = 'gratis' then
    g := public.gratis_cfg();
    select coalesce(sum(n), 0) into d0 from public.mail_day where day = (now() at time zone 'America/Argentina/Buenos_Aires')::date;
    select coalesce(max(n), 0) into n0 from public.mail_biz where business_id = b.id and month = m;
    if d0 >= (g ->> 'day_cap')::int or n0 >= (g ->> 'mails')::int then return false; end if;
  end if;
  if not public.mail_take(p_kind, p_prio) then return false; end if;
  if b.plan = 'gratis' then
    insert into public.mail_biz (business_id, month, n) values (b.id, m, 1)
    on conflict (business_id, month) do update set n = public.mail_biz.n + 1;
  end if;
  return true;
end $function$;

-- ───────── Tiendas sin uso ─────────
-- Último uso: un turno, un pedido o alguien del negocio dentro del panel (Mats no cuenta).
create or replace function public.gratis_rows()
returns table (id uuid, slug text, name text, status text, email text, phone text, last_use timestamptz, days int, since timestamptz, idle_at timestamptz, turnos int, items int, mails int, s1 timestamptz, s2 timestamptz)
language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if auth.uid() is not null and not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  if auth.uid() is null and coalesce(auth.role(), '') = 'anon' then raise exception 'NO_AUTORIZADO'; end if;
  return query
  select b.id, b.slug, b.name, b.status, o.email,
         coalesce(nullif(b.contact ->> 'whatsapp', ''), (select s.phone from public.signups s where s.business_id = b.id order by s.created_at desc limit 1)),
         u.at, floor(extract(epoch from now() - u.at) / 86400)::int,
         coalesce((b.gratis ->> 'at')::timestamptz, b.created_at), (b.gratis ->> 'idle_at')::timestamptz,
         public.biz_month_turnos(b),
         (select count(*)::int from public.items i where i.business_id = b.id and i.active),
         coalesce((select mb.n from public.mail_biz mb where mb.business_id = b.id and mb.month = date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires')::date), 0),
         (select t.sent_at from public.trial_mails t where t.business_id = b.id and t.step = 'idle1' and t.sent_at > u.at),
         (select t.sent_at from public.trial_mails t where t.business_id = b.id and t.step = 'idle2' and t.sent_at > u.at)
    from public.businesses b
    left join lateral (
      select au.email::text from public.business_members m join auth.users au on au.id = m.user_id
       where m.business_id = b.id and m.role = 'owner'
         and not exists (select 1 from public.platform_admins pa where pa.user_id = m.user_id)
       order by m.created_at limit 1) o on true
    cross join lateral (
      select greatest(b.created_at, (b.gratis ->> 'at')::timestamptz, (b.gratis ->> 'wake')::timestamptz,
        (select max(k.created_at) from public.bookings k where k.business_id = b.id),
        (select max(d.created_at) from public.orders d where d.business_id = b.id),
        (select max(greatest(au.last_sign_in_at, x.at)) from public.business_members m join auth.users au on au.id = m.user_id
           left join lateral (select max(greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'UTC')) as at from auth.sessions s where s.user_id = m.user_id) x on true
          where m.business_id = b.id and not exists (select 1 from public.platform_admins pa where pa.user_id = m.user_id))) as at) u
   where b.plan = 'gratis';
end $function$;

-- Avisos que tocan hoy (los manda mats-prueba, una vez por día). No marca nada: se marca recién si el mail salió.
create or replace function public.idle_due() returns table (id uuid, slug text, name text, email text, step text, days int, left_days int)
language plpgsql stable security definer set search_path to 'public' as $function$
declare g jsonb := public.gratis_cfg();
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'NO_AUTORIZADO'; end if;
  return query
  select r.id, r.slug, r.name, r.email,
         case when r.s1 is null then 'idle1' else 'idle2' end, r.days,
         case when r.s1 is null then greatest((g ->> 'd3')::int - r.days, 14) else greatest((g ->> 'd3')::int - r.days, 7) end
    from public.gratis_rows() r
   where r.status = 'active' and r.email is not null
     and ((r.s1 is null and r.days >= (g ->> 'd1')::int)
       or (r.s1 < now() - interval '7 days' and r.s2 is null and r.days >= (g ->> 'd2')::int));
end $function$;

-- Pausa las que siguen sin uso. Solo si los dos avisos salieron y el último tiene 7 días o más.
create or replace function public.idle_pause() returns table (id uuid, slug text, name text, email text)
language plpgsql security definer set search_path to 'public' as $function$
declare g jsonb := public.gratis_cfg(); r record;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'NO_AUTORIZADO'; end if;
  perform set_config('mats.internal', '1', true);
  for r in select * from public.gratis_rows() x
            where x.status = 'active' and x.days >= (g ->> 'd3')::int and x.s1 is not null and x.s2 < now() - interval '7 days'
  loop
    update public.businesses b set status = 'suspended', gratis = coalesce(b.gratis, '{}'::jsonb) || jsonb_build_object('idle_at', now()) where b.id = r.id;
    id := r.id; slug := r.slug; name := r.name; email := r.email;
    return next;
  end loop;
end $function$;

-- El dueño reabre su tienda pausada por falta de uso (si hay lugar en el plan Gratis).
create or replace function public.gratis_wake(p_business uuid) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare b public.businesses%rowtype;
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  select * into b from public.businesses where id = p_business for update;
  if b.plan <> 'gratis' or b.status <> 'suspended' or not coalesce(b.gratis ? 'idle_at', false) then raise exception 'NO_EXISTE'; end if;
  if (select count(*) from public.businesses where plan = 'gratis' and status = 'active') >= (public.gratis_cfg() ->> 'max_shops')::int
     and not public.is_platform_admin() then raise exception 'SIN_LUGAR'; end if;
  perform set_config('mats.internal', '1', true);
  update public.businesses set status = 'active' where id = p_business;
end $function$;

-- Cuánto usó este mes (lo ve el equipo en su panel).
create or replace function public.gratis_use(p_business uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare b public.businesses%rowtype;
begin
  if not public.is_member(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  select * into b from public.businesses where id = p_business;
  if b.plan is distinct from 'gratis' then return null; end if;
  return public.gratis_cfg() || jsonb_build_object(
    'turnos', public.biz_month_turnos(b),
    'items', (select count(*) from public.items where business_id = b.id and active),
    'used_mails', coalesce((select n from public.mail_biz where business_id = b.id and month = date_trunc('month', now() at time zone 'America/Argentina/Buenos_Aires')::date), 0),
    'hidden', coalesce(jsonb_array_length(b.gratis -> 'items'), 0),
    'idle', coalesce(b.gratis ? 'idle_at', false));
end $function$;
