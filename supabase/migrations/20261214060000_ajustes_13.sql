-- Ronda "13 ajustes" (Maty, 2026-12-14). Regla de oro: cada tienda y academia aislada.
-- Sin DROP ni DELETE (el conector pide confirmaciones que Maty no ve).

-- =====================================================================
-- 6) Cumpleaños: fuera del checkout; se pide recién después de 5 visitas.
-- =====================================================================
create or replace function public.bday_ask(p_token text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare o public.orders; b public.businesses; ph text; n int;
begin
  select * into o from public.orders where access_token = p_token;
  if not found then return false; end if;
  select * into b from public.businesses where id = o.business_id;
  if not public.feat_on(b, 'cumple') then return false; end if;
  ph := right(regexp_replace(coalesce(o.customer->>'te', ''), '\D', '', 'g'), 10);
  if length(ph) < 6 then return false; end if;
  if exists (select 1 from public.clients c where c.business_id = o.business_id and c.phone = ph and c.birthday is not null) then return false; end if;
  select count(*) into n from public.bookings k
   where k.business_id = o.business_id and k.status = 'completado' and not k.noshow
     and right(regexp_replace(coalesce(k.customer->>'te', ''), '\D', '', 'g'), 10) = ph;
  return n >= 5;
end $$;
grant execute on function public.bday_ask(text) to anon, authenticated;

create or replace function public.bday_set(p_token text, p_bd text) returns boolean
language plpgsql security definer set search_path = public as $$
declare o public.orders; ph text;
begin
  if coalesce(p_bd, '') !~ '^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$' then raise exception 'FECHA'; end if;
  if not public.bday_ask(p_token) then return false; end if;
  select * into o from public.orders where access_token = p_token;
  ph := right(regexp_replace(coalesce(o.customer->>'te', ''), '\D', '', 'g'), 10);
  insert into public.clients (business_id, phone, name, birthday)
  values (o.business_id, ph, left(trim(coalesce(o.customer->>'n', '') || ' ' || coalesce(o.customer->>'a', '')), 80), p_bd)
  on conflict (business_id, phone) do update set birthday = coalesce(public.clients.birthday, excluded.birthday), updated_at = now();
  return true;
end $$;
grant execute on function public.bday_set(text, text) to anon, authenticated;

-- =====================================================================
-- 13) Encender / apagar el turnero desde el panel del dueño (booking.paused).
--     No borra nada; el equipo puede seguir cargando turnos a mano.
-- =====================================================================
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
  if tg_op = 'INSERT' and new.status <> 'bloqueado' and not public.is_member(new.business_id) and exists (
       select 1 from public.businesses where id = new.business_id and coalesce(booking->>'paused', 'false') = 'true') then
    raise exception 'TURNERO_PAUSADO';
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

-- =====================================================================
-- 11) Planes: profesionales incluidos + profesionales extra con costo.
--     plan_meta.<plan> = {label, price, hint, order, pros, pro_price, bullets[]}
-- =====================================================================
alter table public.businesses add column if not exists extra_pros int not null default 0 check (extra_pros between 0 and 50);
alter table public.businesses add column if not exists buy_at timestamptz;

create or replace function public.plan_pros(p_tier text) returns int
language sql stable security definer set search_path = public as $$
  select greatest(1, coalesce(nullif(c.plan_meta -> coalesce(nullif(p_tier, ''), 'pro') ->> 'pros', '')::int, 1)) from public.platform_cfg c where c.id = 1
$$;
create or replace function public.biz_max_staff(p_biz uuid) returns int
language sql stable security definer set search_path = public as $$
  select greatest(coalesce(b.max_staff, 1), public.plan_pros(b.tier) + coalesce(b.extra_pros, 0)) from public.businesses b where b.id = p_biz
$$;
grant execute on function public.plan_pros(text) to anon, authenticated;
grant execute on function public.biz_max_staff(uuid) to anon, authenticated;

create or replace function public.guard_staff_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  if not new.active then return new; end if;
  if tg_op = 'UPDATE' and old.active then return new; end if;
  lim := public.biz_max_staff(new.business_id);
  perform pg_advisory_xact_lock(hashtextextended('staff:' || new.business_id::text, 0));
  select count(*) into n from public.staff where business_id = new.business_id and active and id <> new.id;
  if n >= coalesce(lim, 1) then raise exception 'LIMITE_PROFESIONALES: %', coalesce(lim, 1); end if;
  return new;
end $$;

-- Solo la plataforma (o un cambio interno) toca plan, vencimiento, límites y profesionales extra.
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
    or new.max_staff is distinct from old.max_staff
    or new.max_courses is distinct from old.max_courses
    or new.extra_pros is distinct from old.extra_pros
    or new.buy_at is distinct from old.buy_at) then
    raise exception 'SOLO_PLATAFORMA';
  end if;
  return new;
end $$;

-- Precio del abono: plan + profesionales extra. El descuento de "pagar durante la prueba" no aplica a compras directas.
create or replace function public.abono_price(p_biz uuid) returns numeric
language sql stable security definer set search_path = public as $$
  with x as (
    select b.*, c.early_pct, c.founder_price, c.founder_slots,
      coalesce((c.plan_meta -> coalesce(nullif(b.tier, ''), 'pro') ->> 'price')::numeric, c.price_month) as list,
      coalesce(nullif(c.plan_meta -> coalesce(nullif(b.tier, ''), 'pro') ->> 'pro_price', '')::numeric, 0) * coalesce(b.extra_pros, 0) as extra,
      (c.founder_price is not null and (b.founder or (select count(*) from public.businesses f where f.founder) < c.founder_slots)) as is_f
    from public.businesses b, public.platform_cfg c where b.id = p_biz and c.id = 1)
  select case when x.list is null then null
              when x.plan = 'free' and x.buy_at is null and x.early_pct > 0 and x.active_until is not null and x.active_until > now()
              then round(base * (100 - x.early_pct) / 100) + x.extra else base + x.extra end
  from x, lateral (select case when x.is_f then least(x.founder_price, x.list) else x.list end as base) p
$$;

create or replace function public.abono_quote(p_business uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.is_member(p_business) then jsonb_build_object(
    'month', public.abono_price(p_business),
    'year', public.abono_price(p_business) * c.year_months,
    'list', coalesce((c.plan_meta -> coalesce(nullif(b.tier, ''), 'pro') ->> 'price')::numeric, c.price_month),
    'early', c.early_pct, 'months', c.year_months, 'grace', c.grace_days,
    'founder', c.founder_price is not null and public.abono_price(p_business) <= c.founder_price,
    'days', c.plan_days, 'tier', coalesce(nullif(b.tier, ''), 'pro'), 'plans', c.plan_meta,
    'extra', coalesce(b.extra_pros, 0), 'pros', public.plan_pros(b.tier), 'max_staff', public.biz_max_staff(b.id)) else null end
  from public.platform_cfg c, public.businesses b where c.id = 1 and b.id = p_business
$$;

-- El dueño suma o quita profesionales extra (se cobra en el próximo abono).
create or replace function public.abono_set_extra(p_business uuid, p_n int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  if p_n is null or p_n < 0 or p_n > 50 then raise exception 'CANTIDAD'; end if;
  perform set_config('mats.internal', '1', true);
  update public.businesses set extra_pros = p_n where id = p_business;
end $$;
grant execute on function public.abono_set_extra(uuid, int) to authenticated;

-- =====================================================================
-- 12) Compra directa de planes desde la página de ventas.
-- =====================================================================
alter table public.platform_cfg add column if not exists bank jsonb not null default '{}'::jsonb;

create or replace function public.mats_bank() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select bank from public.platform_cfg where id = 1), '{}'::jsonb)
$$;
grant execute on function public.mats_bank() to anon, authenticated;

create or replace function public.platform_set_bank(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  update public.platform_cfg set bank = jsonb_build_object(
    'alias', left(coalesce(p->>'alias', ''), 60), 'cbu', left(regexp_replace(coalesce(p->>'cbu', ''), '\D', '', 'g'), 22),
    'titular', left(coalesce(p->>'titular', ''), 80), 'banco', left(coalesce(p->>'banco', ''), 60), 'cuit', left(coalesce(p->>'cuit', ''), 20)), updated_at = now()
  where id = 1;
end $$;

create table if not exists public.abono_transfers (
  id          bigint generated always as identity primary key,
  business_id uuid not null references public.businesses (id) on delete cascade,
  tier        text not null,
  extra_pros  int not null default 0,
  amount      numeric not null,
  year        boolean not null default false,
  path        text not null check (length(path) between 5 and 300),
  note        text not null default '' check (length(note) <= 500),
  status      text not null default 'pendiente' check (status in ('pendiente', 'aprobado', 'rechazado')),
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz
);
create index if not exists abono_transfers_st on public.abono_transfers (status, created_at);
alter table public.abono_transfers enable row level security;
revoke all on public.abono_transfers from anon;
do $$ begin
  if not exists (select 1 from pg_policy where polname = 'abtr_read' and polrelid = 'public.abono_transfers'::regclass) then
    create policy abtr_read on public.abono_transfers for select using (public.is_owner(business_id) or public.is_platform_admin());
  end if;
end $$;

-- Crea la tienda del comprador (queda lista para usar) y devuelve la clave temporal para entrar al toque.
create or replace function public.plan_buy(p_business text, p_slug text, p_owner text, p_email text, p_phone text, p_tier text, p_extra int default 0, p_device text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_slug text := lower(trim(p_slug)); v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
        v_email text := lower(trim(coalesce(p_email, ''))); v_pass text; v_biz uuid; v_id uuid; v_extra int := greatest(0, least(50, coalesce(p_extra, 0)));
begin
  if not (public.plan_meta() ? coalesce(p_tier, '')) or coalesce((public.plan_meta() -> p_tier ->> 'price')::numeric, 0) <= 0 then raise exception 'PLAN'; end if;
  if length(trim(coalesce(p_business, ''))) not between 2 and 60 or length(trim(coalesce(p_owner, ''))) not between 2 and 60 then raise exception 'FALTAN_DATOS'; end if;
  if v_slug !~ '^[a-z0-9]([a-z0-9-]{1,28})[a-z0-9]$' or v_slug in ('admin','plataforma','login','pedido','empezar','comprar','api','cal','auth','restablecer','salir','precios','ayuda') then raise exception 'LINK_INVALIDO'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 120 then raise exception 'EMAIL_INVALIDO'; end if;
  if length(v_phone) not between 8 and 15 then raise exception 'TELEFONO_INVALIDO'; end if;
  if (select count(*) from public.signups where created_at > now() - interval '1 hour') >= 40 then raise exception 'DEMASIADAS_SOLICITUDES'; end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email) then raise exception 'EMAIL_USADO'; end if;
  if exists (select 1 from public.businesses where slug = v_slug) or exists (select 1 from public.signups where slug = v_slug and status = 'nueva') then raise exception 'LINK_USADO'; end if;

  perform set_config('mats.internal', '1', true);
  v_pass := 'Mats-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
  v_biz := public.biz_create_core(v_slug, trim(p_business), v_email, v_pass, 'free');
  perform public.seed_core(v_biz);
  -- 3 días para completar el pago; al pagar se suman los días del plan.
  update public.businesses
     set active_until = now() + interval '3 days', tier = p_tier, extra_pros = v_extra, buy_at = now(),
         contact = coalesce(contact, '{}'::jsonb) || jsonb_build_object('whatsapp', v_phone)
   where id = v_biz;
  insert into public.signups (business, slug, owner, email, phone, status, business_id, device, tier, pass_tmp)
  values (trim(p_business), v_slug, trim(p_owner), v_email, v_phone, 'aprobada', v_biz, left(nullif(trim(coalesce(p_device, '')), ''), 80), p_tier, v_pass)
  returning id into v_id;
  perform public.signup_mail_send(v_id);
  return jsonb_build_object('ok', true, 'slug', v_slug, 'id', v_biz, 'email', v_email, 'pass', v_pass, 'amount', public.abono_price(v_biz));
end $$;
grant execute on function public.plan_buy(text, text, text, text, text, text, int, text) to anon, authenticated;

-- El mail de bienvenida de una compra no habla de "prueba" (days = 0 = compra).
create or replace function public.signup_mail_take(p_id uuid)
returns table(email text, owner text, business text, slug text, pass text, days integer)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with o as (select s.id, s.email, s.owner, s.business, s.slug, s.pass_tmp, s.business_id from public.signups s
              where s.id = p_id and s.mail_at is null and s.pass_tmp is not null for update),
       u as (update public.signups s set mail_at = now(), pass_tmp = null from o where s.id = o.id returning s.id)
  select o.email, o.owner, o.business, o.slug, o.pass_tmp,
         case when exists (select 1 from public.businesses b where b.id = o.business_id and b.buy_at is not null) then 0
              else (select c.trial_days from public.platform_cfg c where c.id = 1) end
    from o join u on u.id = o.id;
end $$;

-- Las compras directas no reciben los mails de "tu prueba termina".
create or replace function public.trial_targets_v2()
returns table(id uuid, slug text, name text, created_at timestamptz, active_until timestamptz, turnos int, email text, sent text[], tier text, servicios int, logo boolean)
language sql stable security definer set search_path = public as $$
  select b.id, b.slug, b.name, b.created_at, b.active_until,
    (select count(*)::int from public.bookings k where k.business_id = b.id and k.status in ('reservado', 'completado')),
    (select au.email::text from public.business_members m join auth.users au on au.id = m.user_id
      where m.business_id = b.id and m.role = 'owner' order by m.created_at limit 1),
    coalesce((select array_agg(t.step) from public.trial_mails t where t.business_id = b.id), '{}'),
    coalesce(nullif(b.tier, ''), 'pro'),
    (select count(*)::int from public.items i where i.business_id = b.id and i.kind = 'service'),
    coalesce(b.brand->>'logo', '') not in ('', '/brand/mats-logo-white.png', '/brand/mats-logo.png')
  from public.businesses b
  where b.plan = 'free' and b.buy_at is null and b.slug <> 'demo' and b.active_until is not null and b.active_until > now() - interval '9 days'
$$;

-- Pago por transferencia: el comprobante es obligatorio (sin excepciones). Lo aprueba Mats.
create or replace function public.abono_transfer(p_business uuid, p_path text, p_year boolean default false, p_note text default '') returns bigint
language plpgsql security definer set search_path = public as $$
declare b public.businesses; v_id bigint; v_amt numeric; c public.platform_cfg;
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  if coalesce(p_path, '') !~ ('^' || p_business::text || '/abono/[A-Za-z0-9._-]{3,120}$') then raise exception 'FALTA_COMPROBANTE'; end if;
  if (select count(*) from public.abono_transfers where business_id = p_business and created_at > now() - interval '1 day') >= 5 then raise exception 'DEMASIADOS'; end if;
  select * into b from public.businesses where id = p_business;
  select * into c from public.platform_cfg where id = 1;
  v_amt := public.abono_price(p_business) * (case when p_year then c.year_months else 1 end);
  if v_amt is null then raise exception 'SIN_PRECIO'; end if;
  insert into public.abono_transfers (business_id, tier, extra_pros, amount, year, path, note)
  values (p_business, coalesce(nullif(b.tier, ''), 'pro'), coalesce(b.extra_pros, 0), v_amt, coalesce(p_year, false), p_path, left(coalesce(p_note, ''), 500))
  returning id into v_id;
  return v_id;
end $$;
grant execute on function public.abono_transfer(uuid, text, boolean, text) to authenticated;

create or replace function public.platform_transfers() returns table(id bigint, business_id uuid, slug text, name text, tier text, extra_pros int, amount numeric, year boolean, path text, note text, status text, created_at timestamptz, phone text)
language sql stable security definer set search_path = public as $$
  select t.id, t.business_id, b.slug, b.name, t.tier, t.extra_pros, t.amount, t.year, t.path, t.note, t.status, t.created_at, b.contact->>'whatsapp'
    from public.abono_transfers t join public.businesses b on b.id = t.business_id
   where public.is_platform_admin() order by (t.status = 'pendiente') desc, t.created_at desc limit 100
$$;

create or replace function public.platform_transfer_review(p_id bigint, p_ok boolean) returns text
language plpgsql security definer set search_path = public as $$
declare t public.abono_transfers; r text;
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  select * into t from public.abono_transfers where id = p_id for update;
  if not found or t.status <> 'pendiente' then return 'ya_revisado'; end if;
  if p_ok then
    r := public.abono_paid(t.business_id, 'tr:' || t.id, t.amount, t.year);
    if r not in ('ok', 'ya_pagado') then return r; end if;
  end if;
  update public.abono_transfers set status = case when p_ok then 'aprobado' else 'rechazado' end, reviewed_at = now() where id = p_id;
  return 'ok';
end $$;
