-- Ronda 31: compras por transferencia con aprobación, 3% por transferencia, cambios de plan con prorrateo,
-- cursos y profesionales adicionales, confirmación por WhatsApp una sola vez y mail al reprogramar.
-- Sin DROP, sin DELETE, sin REVOKE. Se puede correr más de una vez.

alter table public.platform_cfg add column if not exists transfer_pct numeric not null default 3;
alter table public.businesses add column if not exists extra_courses integer not null default 0;
alter table public.businesses add column if not exists next_cfg jsonb;   -- bajada de plan programada para el próximo pago
alter table public.businesses add column if not exists chg jsonb;        -- subida/adicionales esperando el pago
alter table public.abono_transfers add column if not exists kind text not null default 'abono';
alter table public.abono_transfers add column if not exists chg jsonb;
alter table public.bookings add column if not exists wa_conf_at timestamptz;
alter table public.bookings add column if not exists move_mail_due timestamptz;
create index if not exists bookings_move_mail_idx on public.bookings (move_mail_due) where move_mail_due is not null;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'businesses_extra_courses_range') then
    alter table public.businesses add constraint businesses_extra_courses_range check (extra_courses between 0 and 50);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'platform_cfg_transfer_pct_range') then
    alter table public.platform_cfg add constraint platform_cfg_transfer_pct_range check (transfer_pct between 0 and 30);
  end if;
end $$;

-- Cursos incluidos y precio del curso adicional por plan (Mats los cambia en Planes).
update public.platform_cfg c
   set plan_meta = (select jsonb_object_agg(k, case
                      when v ? 'courses' then v
                      else v || jsonb_build_object('courses', case when k in ('academia', 'total') then 3 else 0 end, 'course_price', 15000) end)
                      from jsonb_each(c.plan_meta) e(k, v))
 where c.id = 1 and exists (select 1 from jsonb_each(c.plan_meta) e(k, v) where not v ? 'courses');

-- Las columnas nuevas del plan solo las cambia Mats (o las funciones de cobro).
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
    or new.extra_courses is distinct from old.extra_courses
    or new.max_photos is distinct from old.max_photos
    or new.extra_pros is distinct from old.extra_pros
    or new.paid_extra is distinct from old.paid_extra
    or new.next_cfg is distinct from old.next_cfg
    or new.chg is distinct from old.chg
    or new.buy_at is distinct from old.buy_at) then
    raise exception 'SOLO_PLATAFORMA';
  end if;
  return new;
end $$;

-- ---------- Precios ----------

-- Precio por mes de una combinación (plan + profesionales extra + cursos extra) para esta tienda.
-- Igual que antes: precio fundador si corresponde y descuento por pagar durante la prueba.
create or replace function public.abono_price_for(p_biz uuid, p_tier text, p_extra int, p_courses int)
returns numeric language sql stable security definer set search_path = public as $$
  with x as (
    select b.*, c.early_pct, c.founder_pct, c.founder_slots,
      coalesce((c.plan_meta -> coalesce(nullif(p_tier, ''), 'pro') ->> 'price')::numeric, c.price_month) as list,
      coalesce(nullif(c.plan_meta -> coalesce(nullif(p_tier, ''), 'pro') ->> 'pro_price', '')::numeric, 0) * greatest(coalesce(p_extra, 0), 0)
      + coalesce(nullif(c.plan_meta -> coalesce(nullif(p_tier, ''), 'pro') ->> 'course_price', '')::numeric, 15000) * greatest(coalesce(p_courses, 0), 0) as extra,
      (c.founder_pct > 0 and (b.founder or (select count(*) from public.businesses f where f.founder) < c.founder_slots)) as is_f
    from public.businesses b, public.platform_cfg c where b.id = p_biz and c.id = 1)
  select case when x.list is null then null
              when x.plan = 'free' and x.buy_at is null and x.early_pct > 0 and x.active_until is not null and x.active_until > now()
              then round(base * (100 - x.early_pct) / 100) + x.extra else base + x.extra end
  from x, lateral (select case when x.is_f then round(x.list * (100 - x.founder_pct) / 100) else x.list end as base) p
$$;

-- El abono que se cobra en la próxima renovación (si hay una bajada programada, ya con el plan nuevo).
create or replace function public.abono_price(p_biz uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select public.abono_price_for(b.id,
           coalesce(b.next_cfg ->> 'tier', b.tier),
           coalesce((b.next_cfg ->> 'extra')::int, b.extra_pros, 0),
           coalesce((b.next_cfg ->> 'courses')::int, b.extra_courses, 0))
    from public.businesses b where b.id = p_biz
$$;

-- Lo que paga hoy la tienda (sin la bajada programada): base para calcular el prorrateo.
create or replace function public.abono_price_now(p_biz uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select public.abono_price_for(b.id, b.tier, least(coalesce(b.extra_pros, 0), coalesce(b.paid_extra, b.extra_pros, 0)), coalesce(b.extra_courses, 0))
    from public.businesses b where b.id = p_biz
$$;

-- Cursos: los que trae el plan + los adicionales; nunca menos que el límite que ya tenía la tienda. null = sin límite.
create or replace function public.biz_max_courses(p_biz uuid)
returns int language sql stable security definer set search_path = public as $$
  select case when b.max_courses is null then null
              else greatest(b.max_courses,
                            coalesce(nullif(c.plan_meta -> coalesce(nullif(b.tier, ''), 'pro') ->> 'courses', '')::int, 0) + coalesce(b.extra_courses, 0)) end
    from public.businesses b left join public.platform_cfg c on c.id = 1
   where b.id = p_biz
$$;
grant execute on function public.biz_max_courses(uuid) to anon, authenticated;

create or replace function public.guard_academia_courses()
returns trigger language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  if new.key <> 'state' or public.is_platform_admin() then return new; end if;
  lim := public.biz_max_courses(new.business_id);
  if lim is null then return new; end if;
  select count(*) into n from jsonb_array_elements(coalesce(new.val -> 'courses', '[]'::jsonb)) c where coalesce(c ->> 'src', '') = '';
  if n > lim then raise exception 'LIMITE_CURSOS: %', lim; end if;
  return new;
end $$;

-- Datos del plan para el panel del dueño (se suman transferencia, cursos y cambios pendientes).
create or replace function public.abono_quote(p_business uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.is_member(p_business) then jsonb_build_object(
    'month', public.abono_price(p_business),
    'now', public.abono_price_now(p_business),
    'year', public.abono_price(p_business) * c.year_months,
    'list', coalesce((c.plan_meta -> coalesce(nullif(b.tier, ''), 'pro') ->> 'price')::numeric, c.price_month),
    'early', c.early_pct, 'months', c.year_months, 'grace', c.grace_days,
    'founder', c.founder_pct > 0 and (b.founder or (select count(*) from public.businesses f where f.founder) < c.founder_slots),
    'fpct', c.founder_pct, 'tpct', c.transfer_pct,
    'days', c.plan_days, 'tier', coalesce(nullif(b.tier, ''), 'pro'), 'plans', c.plan_meta,
    'extra', coalesce(b.extra_pros, 0), 'pros', public.plan_pros(b.tier), 'max_staff', public.biz_max_staff(b.id),
    'courses', coalesce(b.extra_courses, 0), 'max_courses', public.biz_max_courses(b.id),
    'plan', b.plan, 'bought', b.buy_at is not null, 'until', b.active_until,
    'live', public.biz_live(b.status, b.active_until),
    'next', b.next_cfg, 'chg', b.chg,
    'pending', (select t.kind from public.abono_transfers t where t.business_id = b.id and t.status = 'pendiente' order by t.created_at desc limit 1)
  ) else null end
  from public.platform_cfg c, public.businesses b where c.id = 1 and b.id = p_business
$$;

-- ---------- Compra desde la página de ventas ----------

-- Igual que antes, pero el mail con el acceso ya NO sale al comprar: sale cuando el pago se acredita
-- (Mercado Pago aprobado o transferencia aprobada por Mats).
create or replace function public.plan_buy(p_business text, p_slug text, p_owner text, p_email text, p_phone text, p_tier text, p_extra integer default 0, p_device text default null)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $function$
declare v_slug text := lower(trim(p_slug)); v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
        v_email text := lower(trim(coalesce(p_email, ''))); v_pass text; v_biz uuid; v_id uuid; v_extra int := greatest(0, least(50, coalesce(p_extra, 0)));
begin
  if not (public.plan_meta() ? coalesce(p_tier, '')) or coalesce((public.plan_meta() -> p_tier ->> 'price')::numeric, 0) <= 0 then raise exception 'PLAN'; end if;
  if coalesce((public.plan_meta() -> p_tier ->> 'extra_off')::boolean, false) then v_extra := 0; end if;
  if length(trim(coalesce(p_business, ''))) not between 2 and 60 or length(trim(coalesce(p_owner, ''))) not between 2 and 60 then raise exception 'FALTAN_DATOS'; end if;
  if v_slug !~ '^[a-z0-9]([a-z0-9-]{1,28})[a-z0-9]$' or v_slug in ('admin','plataforma','login','pedido','empezar','comprar','api','cal','auth','restablecer','salir','precios','ayuda','legal') then raise exception 'LINK_INVALIDO'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 120 then raise exception 'EMAIL_INVALIDO'; end if;
  if length(v_phone) not between 8 and 15 then raise exception 'TELEFONO_INVALIDO'; end if;
  if (select count(*) from public.signups where created_at > now() - interval '1 hour') >= 40 then raise exception 'DEMASIADAS_SOLICITUDES'; end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email) then raise exception 'EMAIL_USADO'; end if;
  if exists (select 1 from public.businesses where slug = v_slug) or exists (select 1 from public.signups where slug = v_slug and status = 'nueva') then raise exception 'LINK_USADO'; end if;
  perform set_config('mats.internal', '1', true);
  v_pass := 'Mats-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
  v_biz := public.biz_create_core(v_slug, trim(p_business), v_email, v_pass, 'free');
  perform public.seed_core(v_biz);
  update public.businesses
     set active_until = now() + interval '3 days', tier = p_tier, extra_pros = v_extra, buy_at = now(),
         contact = coalesce(contact, '{}'::jsonb) || jsonb_build_object('whatsapp', v_phone)
   where id = v_biz;
  insert into public.signups (business, slug, owner, email, phone, status, business_id, device, tier, pass_tmp)
  values (trim(p_business), v_slug, trim(p_owner), v_email, v_phone, 'aprobada', v_biz, left(nullif(trim(coalesce(p_device, '')), ''), 80), p_tier, v_pass)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'slug', v_slug, 'id', v_biz, 'email', v_email, 'pass', v_pass, 'amount', public.abono_price(v_biz));
end $function$;

-- Manda el acceso pendiente de una compra (una sola vez: signup_mail_take marca mail_at).
create or replace function public.signup_mail_paid(p_biz uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s record;
begin
  if coalesce(current_setting('mats.internal', true), '') <> '1' and coalesce(auth.role(), '') <> 'service_role' then raise exception 'NO_AUTORIZADO'; end if;
  for s in select id from public.signups where business_id = p_biz and mail_at is null and pass_tmp is not null loop
    perform public.signup_mail_send(s.id);
  end loop;
end $$;

-- ---------- Pagos del abono ----------

-- Igual que antes + 3% menos si es transferencia, aplica la bajada programada y manda el acceso de una compra.
create or replace function public.abono_paid(p_biz uuid, p_payment text, p_amount numeric, p_year boolean default false)
returns text language plpgsql security definer set search_path = public as $function$
declare c public.platform_cfg%rowtype; v_min numeric; v_days int; b public.businesses%rowtype; v_founder boolean;
begin
  select * into c from public.platform_cfg where id = 1;
  select * into b from public.businesses where id = p_biz for update;
  if not found or public.abono_price(p_biz) is null then return 'monto_menor'; end if;
  v_min := public.abono_price(p_biz) * (case when p_year then c.year_months else 1 end);
  if p_payment like 'tr:%' then v_min := round(v_min * (100 - coalesce(c.transfer_pct, 0)) / 100); end if;
  if p_amount + 0.5 < v_min then return 'monto_menor'; end if;
  v_days := case when p_year then 365 else c.plan_days end;
  v_founder := c.founder_pct > 0 and (b.founder or (select count(*) from public.businesses f where f.founder) < c.founder_slots);
  begin
    insert into public.plan_payments (business_id, mp_payment, amount, days) values (p_biz, p_payment, p_amount, v_days);
  exception when unique_violation then return 'ya_pagado';
  end;
  perform set_config('mats.internal', '1', true);
  update public.businesses
     -- Compra desde la página de ventas: los 3 días de espera del pago no se suman (el plan arranca hoy).
     set active_until = (case when plan = 'free' and buy_at is not null then now() else greatest(now(), coalesce(active_until, now())) end) + make_interval(days => v_days),
         status = 'active', plan = 'pro', founder = founder or v_founder,
         tier = coalesce(next_cfg ->> 'tier', tier),
         extra_pros = coalesce((next_cfg ->> 'extra')::int, extra_pros),
         extra_courses = coalesce((next_cfg ->> 'courses')::int, extra_courses),
         paid_extra = coalesce((next_cfg ->> 'extra')::int, extra_pros, 0),
         next_cfg = null, chg = null
   where id = p_biz;
  if b.ref_by is not null and not exists (select 1 from public.plan_payments where business_id = p_biz and ref_paid) then
    update public.businesses set active_until = greatest(now(), coalesce(active_until, now())) + make_interval(days => c.plan_days), status = 'active'
     where id = b.ref_by;
    update public.plan_payments set ref_paid = true where business_id = p_biz and mp_payment = p_payment;
  end if;
  perform public.signup_mail_paid(p_biz);
  return 'ok';
end $function$;

-- Comprobante del abono: el importe ya sale con el descuento por transferencia.
create or replace function public.abono_transfer(p_business uuid, p_path text, p_year boolean default false, p_note text default '')
returns bigint language plpgsql security definer set search_path = public as $function$
declare b public.businesses; v_id bigint; v_amt numeric; c public.platform_cfg;
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  if coalesce(p_path, '') !~ ('^' || p_business::text || '/abono/[A-Za-z0-9._-]{3,120}$') then raise exception 'FALTA_COMPROBANTE'; end if;
  if (select count(*) from public.abono_transfers where business_id = p_business and created_at > now() - interval '1 day') >= 5 then raise exception 'DEMASIADOS'; end if;
  if exists (select 1 from public.abono_transfers where business_id = p_business and status = 'pendiente' and kind = 'abono' and path = p_path) then raise exception 'DUPLICADO'; end if;
  select * into b from public.businesses where id = p_business;
  select * into c from public.platform_cfg where id = 1;
  v_amt := public.abono_price(p_business) * (case when p_year then c.year_months else 1 end);
  if v_amt is null then raise exception 'SIN_PRECIO'; end if;
  v_amt := round(v_amt * (100 - coalesce(c.transfer_pct, 0)) / 100);
  insert into public.abono_transfers (business_id, tier, extra_pros, amount, year, path, note, kind)
  values (p_business, coalesce(nullif(b.tier, ''), 'pro'), coalesce(b.extra_pros, 0), v_amt, coalesce(p_year, false), p_path, left(coalesce(p_note, ''), 500), 'abono')
  returning id into v_id;
  return v_id;
end $function$;

-- ---------- Cambios de plan y adicionales durante la vigencia ----------

-- Cuánto cuesta pasar a otra combinación. Subir: se paga hoy la diferencia solo por los días que faltan
-- (prorrateo) y el vencimiento no cambia. Bajar: no se cobra nada y rige desde la próxima renovación.
create or replace function public.abono_change_quote(p_business uuid, p_tier text, p_extra int, p_courses int)
returns jsonb language plpgsql stable security definer set search_path = public as $$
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
    'paid', b.plan <> 'free' and public.biz_live(b.status, b.active_until));
end $$;
grant execute on function public.abono_change_quote(uuid, text, int, int) to authenticated;

-- Aplica una combinación ya pagada (o sin costo). Uso interno.
create or replace function public.abono_change_apply(p_business uuid, p_cfg jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('mats.internal', true), '') <> '1' and coalesce(auth.role(), '') <> 'service_role' and not public.is_platform_admin() then
    raise exception 'NO_AUTORIZADO';
  end if;
  perform set_config('mats.internal', '1', true);
  update public.businesses
     set tier = coalesce(p_cfg ->> 'tier', tier),
         extra_pros = coalesce((p_cfg ->> 'extra')::int, extra_pros),
         paid_extra = coalesce((p_cfg ->> 'extra')::int, extra_pros, 0),
         extra_courses = coalesce((p_cfg ->> 'courses')::int, extra_courses),
         chg = null, next_cfg = null
   where id = p_business;
end $$;

-- El dueño pide el cambio. Si sube: queda esperando el pago (Mercado Pago o transferencia).
-- Si baja: queda programado para la próxima renovación. Si cuesta 0: se aplica al instante.
create or replace function public.abono_change_req(p_business uuid, p_tier text, p_extra int, p_courses int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare b public.businesses%rowtype; q jsonb; v_cfg jsonb; v_extra int := greatest(0, least(50, coalesce(p_extra, 0))); v_courses int := greatest(0, least(50, coalesce(p_courses, 0)));
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  select * into b from public.businesses where id = p_business for update;
  if b.plan = 'free' or not public.biz_live(b.status, b.active_until) then raise exception 'SIN_PLAN_ACTIVO'; end if;
  if coalesce((public.plan_meta() -> p_tier ->> 'extra_off')::boolean, false) then v_extra := 0; end if;
  if coalesce(nullif(public.plan_meta() -> p_tier ->> 'pro_price', '')::numeric, 0) <= 0 then v_extra := 0; end if;
  q := public.abono_change_quote(p_business, p_tier, v_extra, v_courses);
  v_cfg := jsonb_build_object('tier', p_tier, 'extra', v_extra, 'courses', v_courses);
  perform set_config('mats.internal', '1', true);
  if (q ->> 'down')::boolean then
    -- Volver a lo que ya tiene = cancelar la bajada programada.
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
end $$;
grant execute on function public.abono_change_req(uuid, text, int, int) to authenticated;

-- Pago de un cambio (Mercado Pago «cambio:<id>» o transferencia aprobada «trc:<id>»). Idempotente.
create or replace function public.abono_change_paid(p_biz uuid, p_payment text, p_amount numeric, p_cfg jsonb default null)
returns text language plpgsql security definer set search_path = public as $$
declare b public.businesses%rowtype; c public.platform_cfg%rowtype; v_cfg jsonb; v_min numeric;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  select * into b from public.businesses where id = p_biz for update;
  if not found then return 'sin_tienda'; end if;
  select * into c from public.platform_cfg where id = 1;
  v_cfg := coalesce(p_cfg, b.chg);
  if v_cfg is null then return 'sin_cambio'; end if;
  v_min := coalesce((v_cfg ->> 'amount')::numeric, 0);
  if p_payment like 'trc:%' then v_min := round(v_min * (100 - coalesce(c.transfer_pct, 0)) / 100); end if;
  if p_amount + 0.5 < v_min then return 'monto_menor'; end if;
  begin
    insert into public.plan_payments (business_id, mp_payment, amount, days) values (p_biz, p_payment, p_amount, 0);
  exception when unique_violation then return 'ya_pagado';
  end;
  perform set_config('mats.internal', '1', true);
  perform public.abono_change_apply(p_biz, v_cfg);
  return 'ok';
end $$;
grant execute on function public.abono_change_paid(uuid, text, numeric, jsonb) to authenticated;

-- Comprobante de un cambio de plan o adicional.
create or replace function public.abono_change_transfer(p_business uuid, p_path text, p_note text default '')
returns bigint language plpgsql security definer set search_path = public as $$
declare b public.businesses%rowtype; c public.platform_cfg%rowtype; v_id bigint;
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  if coalesce(p_path, '') !~ ('^' || p_business::text || '/abono/[A-Za-z0-9._-]{3,120}$') then raise exception 'FALTA_COMPROBANTE'; end if;
  if (select count(*) from public.abono_transfers where business_id = p_business and created_at > now() - interval '1 day') >= 5 then raise exception 'DEMASIADOS'; end if;
  select * into b from public.businesses where id = p_business;
  select * into c from public.platform_cfg where id = 1;
  if b.chg is null then raise exception 'SIN_CAMBIO'; end if;
  insert into public.abono_transfers (business_id, tier, extra_pros, amount, year, path, note, kind, chg)
  values (p_business, coalesce(b.chg ->> 'tier', b.tier), coalesce((b.chg ->> 'extra')::int, 0),
          round((b.chg ->> 'amount')::numeric * (100 - coalesce(c.transfer_pct, 0)) / 100), false, p_path, left(coalesce(p_note, ''), 500), 'cambio', b.chg)
  returning id into v_id;
  return v_id;
end $$;
grant execute on function public.abono_change_transfer(uuid, text, text) to authenticated;

-- Mats aprueba o rechaza. Al aprobar una compra nueva sale el mail con el acceso (desde abono_paid).
create or replace function public.platform_transfer_review(p_id bigint, p_ok boolean)
returns text language plpgsql security definer set search_path = public as $function$
declare t public.abono_transfers; r text;
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  select * into t from public.abono_transfers where id = p_id for update;
  if not found or t.status <> 'pendiente' then return 'ya_revisado'; end if;
  if p_ok then
    if t.kind = 'cambio' then
      r := public.abono_change_paid(t.business_id, 'trc:' || t.id, t.amount, t.chg);
    else
      r := public.abono_paid(t.business_id, 'tr:' || t.id, t.amount, t.year);
    end if;
    if r not in ('ok', 'ya_pagado') then return r; end if;
  end if;
  update public.abono_transfers set status = case when p_ok then 'aprobado' else 'rechazado' end, reviewed_at = now() where id = p_id;
  return 'ok';
end $function$;

-- Lista de comprobantes para el panel maestro (con el email y si era una compra nueva).
create or replace function public.platform_transfers2()
returns table(id bigint, business_id uuid, slug text, name text, tier text, extra_pros integer, amount numeric, year boolean, path text, note text,
              status text, created_at timestamptz, phone text, kind text, chg jsonb, email text, first boolean)
language sql stable security definer set search_path = public as $$
  select t.id, t.business_id, b.slug, b.name, t.tier, t.extra_pros, t.amount, t.year, t.path, t.note, t.status, t.created_at,
         coalesce(nullif(b.contact->>'whatsapp', ''), (select s.phone from public.signups s where s.business_id = b.id order by s.created_at desc limit 1)),
         t.kind, t.chg,
         (select s.email from public.signups s where s.business_id = b.id order by s.created_at desc limit 1),
         b.buy_at is not null and not exists (select 1 from public.plan_payments p where p.business_id = b.id and p.mp_payment <> 'tr:' || t.id)
    from public.abono_transfers t join public.businesses b on b.id = t.business_id
   where public.is_platform_admin() order by (t.status = 'pendiente') desc, t.created_at desc limit 100
$$;
grant execute on function public.platform_transfers2() to authenticated;

-- ---------- Reservas ----------

-- Botón «Turno reservado» por WhatsApp del panel: una sola vez por turno. true = es la primera.
create or replace function public.bk_wa_conf(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare b public.bookings%rowtype;
begin
  select * into b from public.bookings where id = p_id for update;
  if not found then return false; end if;
  if not public.is_member(b.business_id) then raise exception 'NO_AUTORIZADO'; end if;
  if b.wa_conf_at is not null then return false; end if;
  update public.bookings set wa_conf_at = now() where id = p_id;
  return true;
end $$;
grant execute on function public.bk_wa_conf(uuid) to authenticated;

-- Si el turno cambia de día u horario (lo cambie el cliente o el negocio): mail con el horario nuevo
-- y el recordatorio de 24 h vuelve a salir para la fecha nueva.
create or replace function public.bk_moved()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.starts_at is distinct from old.starts_at and new.status in ('pendiente', 'reservado') and old.status in ('pendiente', 'reservado')
     and new.starts_at > now() then
    new.move_mail_due := now();
    new.reminded_at := null;
  end if;
  return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'bk_moved' and tgrelid = 'public.bookings'::regclass) then
    create trigger bk_moved before update of starts_at on public.bookings for each row execute function public.bk_moved();
  end if;
end $$;

create or replace function public.move_mail_take(p_limit int default 50)
returns table(email text, name text, biz_name text, slug text, tz text, address text, token text, booking uuid, service text, starts_at timestamptz, logo text)
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'NO_AUTORIZADO'; end if;
  return query
  with picked as (
    select b.id from public.bookings b
     where b.move_mail_due is not null and b.move_mail_due < now() - interval '1 minute'
     order by b.move_mail_due limit p_limit for update of b skip locked
  ), marked as (
    update public.bookings b set move_mail_due = null from picked where b.id = picked.id returning b.*
  )
  select lower(m.customer->>'em'), m.customer->>'n', z.name, z.slug, coalesce(z.tz, 'America/Argentina/Buenos_Aires'),
         z.contact->>'address', o.access_token, m.id, m.service, m.starts_at, z.brand->>'logo'
    from marked m join public.businesses z on z.id = m.business_id
    left join public.orders o on o.id = m.order_id
   where m.status in ('pendiente', 'reservado') and m.starts_at > now()
     and coalesce(m.customer->>'em', '') ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
     and public.biz_live(z.status, z.active_until) and public.feat_on(z, 'avisos');
end $$;

create or replace function public.nowa_cron()
returns void language plpgsql security definer set search_path = public as $function$
begin
  if public.bk_nowa_tick() > 0 or exists (select 1 from public.orders where nowa_mail is not null) then
    perform net.http_post(url := replace(c.url, '/mats-push', '/mats-recordar'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret), body := '{"nowa":true}'::jsonb)
      from public.push_cfg c where c.id = 1;
  end if;
  if exists (select 1 from public.bookings where status = 'reservado' and conf_mail_at is null
              and confirmed_at > now() - interval '1 day' and starts_at > now())
     or exists (select 1 from public.bookings where move_mail_due is not null and move_mail_due < now() - interval '1 minute') then
    perform net.http_post(url := replace(c.url, '/mats-push', '/mats-recordar'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret), body := '{"conf":true}'::jsonb)
      from public.push_cfg c where c.id = 1;
  end if;
end $function$;

-- Oferta pública de Mats: suma el % de descuento por transferencia.
create or replace function public.mats_offer()
returns jsonb language sql stable security definer set search_path = public as $function$
  select jsonb_build_object('wa', coalesce(support_wa, ''), 'price', price_month, 'trial', trial_days, 'early', early_pct,
                            'grace', grace_days, 'founder', null, 'fpct', founder_pct, 'slots', founder_slots, 'months', year_months,
                            'left', case when founder_pct > 0 then greatest(0, founder_slots - (select count(*) from public.businesses where founder)) else 0 end,
                            'mp', exists (select 1 from public.platform_secrets where id = 1 and mp_token is not null),
                            'tpct', coalesce(transfer_pct, 0))
  from public.platform_cfg where id = 1
$function$;

-- Mats cambia el % de descuento por transferencia desde Configuración.
create or replace function public.platform_set_transfer_pct(p numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  update public.platform_cfg set transfer_pct = greatest(0, least(30, coalesce(p, 0))), updated_at = now() where id = 1;
end $$;
grant execute on function public.platform_set_transfer_pct(numeric) to authenticated;

-- Cursos adicionales durante la prueba o antes de pagar (con plan activo se suman con abono_change_req y se paga la diferencia).
create or replace function public.abono_set_courses(p_business uuid, p_n integer)
returns void language plpgsql security definer set search_path = public as $$
declare b public.businesses%rowtype;
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  if p_n is null or p_n < 0 or p_n > 50 then raise exception 'CANTIDAD'; end if;
  select * into b from public.businesses where id = p_business;
  if b.plan <> 'free' and public.biz_live(b.status, b.active_until) and not public.is_platform_admin() then raise exception 'USAR_CAMBIO'; end if;
  perform set_config('mats.internal', '1', true);
  update public.businesses set extra_courses = p_n where id = p_business;
end $$;
grant execute on function public.abono_set_courses(uuid, integer) to authenticated;

-- Permisos del equipo también en la base: quien no tiene «Turnos» no puede cambiar turnos aunque llame directo.
create or replace function public.can_perm(p_business uuid, p_key text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_owner(p_business) or exists (
    select 1 from public.business_members m
     where m.business_id = p_business and m.user_id = auth.uid() and coalesce(m.perms ->> p_key, 'true') <> 'false')
$$;

create or replace function public.bk_set(p_id uuid, p_status text)
returns boolean language plpgsql security definer set search_path to '' as $function$
declare b public.bookings%rowtype;
begin
  select * into b from public.bookings where id = p_id for update;
  if not found then return false; end if;
  if not public.is_member(b.business_id) or not public.can_perm(b.business_id, 'turnos') then raise exception 'NO_AUTORIZADO'; end if;
  if p_status not in ('pendiente', 'reservado', 'completado', 'cancelado') then raise exception 'ESTADO_INVALIDO'; end if;
  -- Tocar dos veces el mismo estado no repite el cambio (ni la hora de confirmación).
  if b.status <> p_status then
    begin
      update public.bookings
         set status = p_status,
             confirmed_at = case when p_status = 'reservado' then now() else confirmed_at end
       where id = p_id;
    exception when exclusion_violation then raise exception 'TURNO_OCUPADO';
    end;
  end if;
  if b.order_id is not null then
    if p_status in ('reservado', 'completado') and not exists (
         select 1 from public.bookings where order_id = b.order_id and status in ('pendiente', 'vencido')) then
      update public.orders set pay_status = 'pagado', status = 'confirmado'
       where id = b.order_id and pay_status <> 'pagado';
    elsif p_status = 'cancelado' and not exists (
         select 1 from public.bookings where order_id = b.order_id and status not in ('cancelado', 'vencido')) then
      update public.orders set pay_status = 'no_pago', status = 'cancelado'
       where id = b.order_id and pay_status = 'pendiente';
    end if;
  end if;
  return true;
end $function$;

create or replace function public.bk_wa_conf(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare b public.bookings%rowtype;
begin
  select * into b from public.bookings where id = p_id for update;
  if not found then return false; end if;
  if not public.is_member(b.business_id) or not public.can_perm(b.business_id, 'turnos') then raise exception 'NO_AUTORIZADO'; end if;
  if b.wa_conf_at is not null then return false; end if;
  update public.bookings set wa_conf_at = now() where id = p_id;
  return true;
end $$;
