-- Ronda 29: varios profesionales por servicio y límite de servicios por plan. No borra nada.

-- 1) Profesionales extra por servicio (items.staff_id sigue siendo el principal).
alter table public.items add column if not exists staff_more uuid[] not null default '{}';

create or replace function public.guard_item_staff()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.staff_id is not null and not exists (select 1 from public.staff where id = new.staff_id and business_id = new.business_id) then
    raise exception 'PROFESIONAL_DE_OTRO_NEGOCIO';
  end if;
  if coalesce(cardinality(new.staff_more), 0) > 0 then
    if cardinality(new.staff_more) > 30 then raise exception 'DEMASIADOS_PROFESIONALES'; end if;
    if exists (select 1 from unnest(new.staff_more) x(id)
                where not exists (select 1 from public.staff st where st.id = x.id and st.business_id = new.business_id)) then
      raise exception 'PROFESIONAL_DE_OTRO_NEGOCIO';
    end if;
  end if;
  return new;
end $$;

do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'items_staff_more' and tgrelid = 'public.items'::regclass) then
    create trigger items_staff_more before update of staff_more on public.items
      for each row execute function public.guard_item_staff();
  end if;
end $$;

-- ¿Ese profesional está libre en ese rango? (misma regla que bk_guard: sin profesional choca con todos)
create or replace function public.bk_staff_free(p_business uuid, p_start timestamptz, p_end timestamptz, p_staff uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.bookings b
     where b.business_id = p_business
       and b.status in ('pendiente', 'reservado', 'bloqueado')
       and b.starts_at < p_end and b.ends_at > p_start
       and (p_staff is null or b.staff_id is null or b.staff_id = p_staff));
$$;

-- 2) place_order: el cliente puede elegir con quién (it.st). Solo se acepta alguien que haga ese servicio.
--    Con «cualquiera» (it.any = true o sin st) se asigna el primero libre de los que lo hacen.
create or replace function public.place_order(p_slug text, p_pay text, p_mode text, p_customer jsonb, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  biz public.businesses%rowtype; it jsonb; pr public.items%rowtype;
  s timestamptz; e timestamptz; q int; pct numeric; d numeric;
  full_t numeric := 0; due_t numeric := 0; lines jsonb := '[]'::jsonb;
  v_no int; oid uuid; v_staff uuid; v_set uuid[]; v_want uuid; v_try uuid[]; c uuid; v_any boolean;
begin
  select * into biz from public.businesses where slug = p_slug and public.biz_live(status, active_until);
  if not found then raise exception 'NEGOCIO_NO_DISPONIBLE'; end if;
  if p_mode not in ('sena', 'total') then raise exception 'ELEGI_PAGO'; end if;
  if p_pay not in ('transfer', 'mp') then raise exception 'PEDIDO_INVALIDO'; end if;
  if coalesce(biz.payments->>p_pay, 'false') <> 'true' then raise exception 'MEDIO_DE_PAGO_DESACTIVADO'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then raise exception 'PEDIDO_INVALIDO'; end if;
  if jsonb_typeof(p_customer) <> 'object' or length(p_customer::text) > 4000
     or coalesce(p_customer->>'n', '') = '' or coalesce(p_customer->>'te', '') = '' then
    raise exception 'FALTAN_DATOS';
  end if;

  perform public.bk_expire(biz.id);
  perform public.order_guard(biz.id, p_customer->>'te');

  update public.businesses set order_seq = order_seq + 1 where id = biz.id returning order_seq into v_no;
  insert into public.orders (business_id, no, customer, items, total, due, pay, pay_mode)
  values (biz.id, v_no, p_customer, '[]', 0, 0, p_pay, p_mode) returning id into oid;

  for it in select * from jsonb_array_elements(p_items) loop
    select * into pr from public.items where id = (it->>'id')::uuid and business_id = biz.id and active;
    if not found then raise exception 'PRODUCTO_NO_DISPONIBLE'; end if;

    if pr.kind = 'service' then
      s := (it->>'s')::timestamptz;
      if s is null then raise exception 'ELEGI_HORARIO: %', pr.name; end if;
      e := s + make_interval(mins => pr.duration_min);
      -- Quiénes hacen este servicio (activos): primero el principal, después los extra.
      select coalesce(array_agg(st.id order by (st.id = pr.staff_id) desc, st.sort, st.name), '{}') into v_set
        from public.staff st
       where st.business_id = biz.id and st.active
         and (st.id = pr.staff_id or st.id = any(coalesce(pr.staff_more, '{}')));
      v_want := nullif(it->>'st', '')::uuid;
      v_any := coalesce((it->>'any')::boolean, v_want is null);
      if v_want is not null and not (v_want = any(v_set)) then
        raise exception 'PROFESIONAL_NO_DISPONIBLE: %', pr.name;
      end if;
      if cardinality(v_set) = 0 then
        -- Sin profesional activo: agenda general (choca con todos), como antes.
        v_try := array[null::uuid];
      elsif v_want is not null and not v_any then
        v_try := array[v_want];
      elsif v_want is not null then
        v_try := array[v_want] || array_remove(v_set, v_want);
      else
        v_try := v_set;
      end if;
      v_staff := null;
      c := null;
      foreach v_staff in array v_try loop
        if public.bk_slot_staff(biz.id, s, e, v_staff) and public.bk_staff_free(biz.id, s, e, v_staff) then
          c := coalesce(v_staff, '00000000-0000-0000-0000-000000000000'::uuid);
          exit;
        end if;
      end loop;
      if c is null then raise exception 'TURNO_NO_DISPONIBLE: %', pr.name; end if;
      pct := coalesce(pr.deposit_pct, nullif(biz.booking->>'dep', '')::numeric, 30);
      d := case p_mode when 'total' then pr.price else ceil(pr.price * pct / 100) end;
      begin
        insert into public.bookings (business_id, order_id, item_id, staff_id, service, starts_at, ends_at,
                                     pay_mode, price, due, customer)
        values (biz.id, oid, pr.id, v_staff, pr.name, s, e, p_mode, pr.price, d,
                jsonb_build_object('n', trim(coalesce(p_customer->>'n', '') || ' ' || coalesce(p_customer->>'a', '')),
                                   'te', p_customer->>'te', 'em', p_customer->>'em'));
      exception when exclusion_violation then raise exception 'TURNO_OCUPADO: %', pr.name;
      end;
      full_t := full_t + pr.price; due_t := due_t + d;
      lines := lines || jsonb_build_array(jsonb_build_object(
        'id', pr.id, 'n', pr.name, 'q', 1, 'p', pr.price, 'd', d, 's', s, 'e', e, 'staff', v_staff));
    else
      q := greatest(1, least(50, coalesce(nullif(it->>'q', '')::int, 1)));
      if pr.stock is not null then
        update public.items set stock = stock - q where id = pr.id and stock >= q;
        if not found then raise exception 'SIN_STOCK: %', pr.name; end if;
      end if;
      full_t := full_t + pr.price * q; due_t := due_t + pr.price * q;
      lines := lines || jsonb_build_array(jsonb_build_object(
        'id', pr.id, 'n', pr.name, 'q', q, 'p', pr.price, 'd', pr.price * q));
    end if;
  end loop;

  update public.orders set items = lines, total = full_t, due = due_t where id = oid;

  return jsonb_build_object(
    'ok', true, 'id', oid, 'no', v_no, 'total', full_t, 'due', due_t,
    'token', (select access_token from public.orders where id = oid),
    'hold', coalesce(nullif(biz.booking->>'hold', '')::numeric, 24));
end $function$;

-- 3) Límite de servicios y productos según el plan + adicionales que habilita Mats.
alter table public.businesses add column if not exists extra_items int not null default 0;

create or replace function public.guard_business_platform_fields()
returns trigger language plpgsql security definer set search_path = public as $$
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
    or new.max_photos is distinct from old.max_photos
    or new.extra_pros is distinct from old.extra_pros
    or new.paid_extra is distinct from old.paid_extra
    or new.buy_at is distinct from old.buy_at) then
    raise exception 'SOLO_PLATAFORMA';
  end if;
  return new;
end $$;

-- Límite efectivo: el fijo que puso Mats a mano; si no, el del plan + adicionales. null = sin límite.
create or replace function public.biz_max_items(p_biz uuid)
returns int language sql stable security definer set search_path = public as $$
  select coalesce(b.max_items,
                  case when coalesce(nullif(c.plan_meta->coalesce(nullif(b.tier, ''), 'pro')->>'max_items', '')::int, 0) > 0
                       then (c.plan_meta->coalesce(nullif(b.tier, ''), 'pro')->>'max_items')::int + greatest(coalesce(b.extra_items, 0), 0) end)
    from public.businesses b left join public.platform_cfg c on c.id = 1
   where b.id = p_biz
$$;
grant execute on function public.biz_max_items(uuid) to anon, authenticated;

-- Cuentan solo los visibles (lo oculto no ocupa lugar). Se controla al crear y al volver a mostrar.
create or replace function public.guard_items_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  if not new.active then return new; end if;
  if tg_op = 'UPDATE' and old.active then return new; end if;
  lim := public.biz_max_items(new.business_id);
  if lim is not null then
    perform pg_advisory_xact_lock(hashtextextended('items:' || new.business_id::text, 0));
    select count(*) into n from public.items where business_id = new.business_id and active and id <> new.id;
    if n >= lim then raise exception 'LIMITE_SERVICIOS: %', lim; end if;
  end if;
  return new;
end $$;

do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'items_limit_on' and tgrelid = 'public.items'::regclass) then
    create trigger items_limit_on before update of active on public.items
      for each row execute function public.guard_items_limit();
  end if;
end $$;

-- Valores iniciales por plan (Maty los cambia en Planes). 0 = sin límite. Solo si todavía no hay ninguno.
update public.platform_cfg
   set plan_meta = (
     select jsonb_object_agg(k, v || jsonb_build_object('max_items',
              case k when 'solo' then 15 when 'inicial' then 30 when 'pro' then 60 when 'academia' then 30 else 0 end))
       from jsonb_each(plan_meta) as e(k, v))
 where id = 1 and plan_meta is not null
   and not exists (select 1 from jsonb_each(plan_meta) as e(k, v) where v ? 'max_items');
