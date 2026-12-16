-- Ventas en la etapa de prueba (2026-12-09).
alter table public.platform_cfg add column if not exists early_pct int not null default 0 check (early_pct between 0 and 90);

-- Lo que ve la tienda/landing: suma el descuento por pagar antes de que termine la prueba.
create or replace function public.mats_offer()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('wa', coalesce(support_wa, ''), 'price', price_month, 'trial', trial_days, 'early', early_pct,
                            'mp', exists (select 1 from public.platform_secrets where id = 1 and mp_token is not null))
  from public.platform_cfg where id = 1
$$;

-- Precio del abono para una tienda: con descuento si está en prueba y todavía no venció.
create or replace function public.abono_price(p_biz uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select case when b.plan = 'free' and c.early_pct > 0 and b.active_until is not null and b.active_until > now()
              then round(c.price_month * (100 - c.early_pct) / 100) else c.price_month end
  from public.businesses b, public.platform_cfg c where b.id = p_biz and c.id = 1
$$;
revoke execute on function public.abono_price(uuid) from public, anon;
grant execute on function public.abono_price(uuid) to authenticated, service_role;

create or replace function public.abono_confirm(p_biz uuid, p_payment text, p_amount numeric)
returns text language plpgsql security definer set search_path = public as $$
declare c public.platform_cfg%rowtype; v_min numeric;
begin
  select * into c from public.platform_cfg where id = 1;
  v_min := public.abono_price(p_biz);
  if c.price_month is null or v_min is null or p_amount + 0.5 < v_min then return 'monto_menor'; end if;
  begin
    insert into public.plan_payments (business_id, mp_payment, amount, days) values (p_biz, p_payment, p_amount, c.plan_days);
  exception when unique_violation then return 'ya_pagado';
  end;
  update public.businesses
     set active_until = greatest(now(), coalesce(active_until, now())) + make_interval(days => c.plan_days),
         status = 'active', plan = 'pro'
   where id = p_biz;
  return 'ok';
end $$;

-- «Lo que ya ganaste con Multi Mats»: reservas tomadas y plata de esos turnos (solo su equipo).
create or replace function public.biz_wins(p_business uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.is_member(p_business) then jsonb_build_object(
    'turnos', count(*),
    'plata', coalesce(sum(price), 0),
    'clientas', count(distinct coalesce(customer->>'phone', customer->>'tel', customer->>'name')))
  else null end
  from public.bookings where business_id = p_business and status in ('reservado', 'completado')
$$;
revoke execute on function public.biz_wins(uuid) from public, anon;
grant execute on function public.biz_wins(uuid) to authenticated;

-- Seguimiento de tiendas en prueba para el panel maestro (termómetro).
create or replace function public.platform_trials() returns table (
  id uuid, slug text, name text, plan text, status text, created_at timestamptz, active_until timestamptz,
  servicios int, turnos int, plata numeric, email text, phone text, last_in timestamptz, logo boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  return query
  select b.id, b.slug, b.name, b.plan, b.status, b.created_at, b.active_until,
    (select count(*)::int from public.items i where i.business_id = b.id and i.kind = 'service'),
    (select count(*)::int from public.bookings k where k.business_id = b.id and k.status in ('reservado', 'completado')),
    (select coalesce(sum(k.price), 0) from public.bookings k where k.business_id = b.id and k.status in ('reservado', 'completado')),
    u.email::text,
    coalesce(nullif(b.contact->>'whatsapp', ''), (select s.phone from public.signups s where s.business_id = b.id or s.slug = b.slug order by s.created_at desc limit 1)),
    u.last_sign_in_at,
    coalesce(b.brand->>'logo', '') not in ('', '/brand/mats-logo-white.png', '/brand/mats-logo.png')
  from public.businesses b
  left join lateral (
    select au.email, au.last_sign_in_at from public.business_members m join auth.users au on au.id = m.user_id
    where m.business_id = b.id and m.role = 'owner' order by m.created_at limit 1) u on true
  where b.plan = 'free'
  order by b.created_at desc;
end $$;
revoke execute on function public.platform_trials() from public, anon;
grant execute on function public.platform_trials() to authenticated;

-- Emails automáticos de la prueba: un registro por paso para no repetir.
create table if not exists public.trial_mails (
  business_id uuid not null references public.businesses (id) on delete cascade,
  step text not null,
  sent_at timestamptz not null default now(),
  primary key (business_id, step)
);
alter table public.trial_mails enable row level security;
revoke all on public.trial_mails from anon, authenticated;

-- ===== Después de la prueba =====
alter table public.platform_cfg add column if not exists grace_days int not null default 3 check (grace_days between 0 and 30);
alter table public.platform_cfg add column if not exists founder_price numeric check (founder_price is null or founder_price > 0);
alter table public.platform_cfg add column if not exists founder_slots int not null default 100 check (founder_slots between 0 and 100000);
alter table public.platform_cfg add column if not exists year_months int not null default 10 check (year_months between 1 and 12);
alter table public.businesses add column if not exists founder boolean not null default false;
alter table public.businesses add column if not exists ref_by uuid references public.businesses (id) on delete set null;
alter table public.signups add column if not exists ref text;
alter table public.plan_payments add column if not exists ref_paid boolean not null default false;

-- Días de gracia: la tienda sigue abierta unos días después de vencer.
create or replace function public.grace_days() returns int language sql stable security definer set search_path = public as $$
  select coalesce((select grace_days from public.platform_cfg where id = 1), 0)
$$;
grant execute on function public.grace_days() to anon, authenticated;
create or replace function public.biz_live(p_status text, p_until timestamptz) returns boolean
language sql stable set search_path = public as $$
  select p_status = 'active' and (p_until is null or p_until + make_interval(days => public.grace_days()) > now())
$$;

-- Precio del abono: fundador (primeras N tiendas que pagan) y descuento por pagar durante la prueba.
create or replace function public.abono_price(p_biz uuid) returns numeric
language sql stable security definer set search_path = public as $$
  with x as (
    select b.*, c.price_month, c.early_pct, c.founder_price, c.founder_slots,
      (c.founder_price is not null and (b.founder or (select count(*) from public.businesses f where f.founder) < c.founder_slots)) as is_f
    from public.businesses b, public.platform_cfg c where b.id = p_biz and c.id = 1)
  select case when x.plan = 'free' and x.early_pct > 0 and x.active_until is not null and x.active_until > now()
              then round(base * (100 - x.early_pct) / 100) else base end
  from x, lateral (select case when x.is_f then least(x.founder_price, x.price_month) else x.price_month end as base) p
$$;
revoke execute on function public.abono_price(uuid) from public, anon;
grant execute on function public.abono_price(uuid) to authenticated, service_role;

-- Precios que ve el dueño en su panel (solo su equipo).
create or replace function public.abono_quote(p_business uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.is_member(p_business) then jsonb_build_object(
    'month', public.abono_price(p_business),
    'year', public.abono_price(p_business) * c.year_months,
    'list', c.price_month, 'early', c.early_pct, 'months', c.year_months, 'grace', c.grace_days,
    'founder', c.founder_price is not null and public.abono_price(p_business) <= c.founder_price,
    'days', c.plan_days) else null end
  from public.platform_cfg c where c.id = 1
$$;
revoke execute on function public.abono_quote(uuid) from public, anon;
grant execute on function public.abono_quote(uuid) to authenticated;

-- Pago aprobado: suma días (mes o año), marca fundador y premia al que la recomendó (1 vez).
create or replace function public.abono_paid(p_biz uuid, p_payment text, p_amount numeric, p_year boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare c public.platform_cfg%rowtype; v_min numeric; v_days int; b public.businesses%rowtype; v_founder boolean;
begin
  select * into c from public.platform_cfg where id = 1;
  select * into b from public.businesses where id = p_biz for update;
  if not found or c.price_month is null then return 'monto_menor'; end if;
  v_min := public.abono_price(p_biz) * (case when p_year then c.year_months else 1 end);
  if p_amount + 0.5 < v_min then return 'monto_menor'; end if;
  v_days := case when p_year then 365 else c.plan_days end;
  v_founder := c.founder_price is not null and (b.founder or (select count(*) from public.businesses f where f.founder) < c.founder_slots);
  begin
    insert into public.plan_payments (business_id, mp_payment, amount, days) values (p_biz, p_payment, p_amount, v_days);
  exception when unique_violation then return 'ya_pagado';
  end;
  update public.businesses
     set active_until = greatest(now(), coalesce(active_until, now())) + make_interval(days => v_days),
         status = 'active', plan = 'pro', founder = founder or v_founder
   where id = p_biz;
  -- Referido: el primer pago de la tienda le regala días a quien la recomendó.
  if b.ref_by is not null and not exists (select 1 from public.plan_payments where business_id = p_biz and ref_paid) then
    update public.businesses set active_until = greatest(now(), coalesce(active_until, now())) + make_interval(days => c.plan_days), status = 'active'
     where id = b.ref_by;
    update public.plan_payments set ref_paid = true where business_id = p_biz and mp_payment = p_payment;
  end if;
  return 'ok';
end $$;
revoke execute on function public.abono_paid(uuid, text, numeric, boolean) from public, anon, authenticated;
grant execute on function public.abono_paid(uuid, text, numeric, boolean) to service_role;

create or replace function public.abono_confirm(p_biz uuid, p_payment text, p_amount numeric)
returns text language sql security definer set search_path = public as $$ select public.abono_paid(p_biz, p_payment, p_amount, false) $$;

-- Referidos: la solicitud guarda quién la recomendó (solo recién creada y una vez).
create or replace function public.signup_ref(p_slug text, p_ref text) returns void
language sql security definer set search_path = public as $$
  update public.signups set ref = lower(left(p_ref, 40))
   where slug = lower(trim(p_slug)) and status = 'nueva' and ref is null and created_at > now() - interval '10 minutes'
     and exists (select 1 from public.businesses where slug = lower(left(p_ref, 40)))
$$;
grant execute on function public.signup_ref(text, text) to anon, authenticated;

create or replace function public.platform_approve_signup(p_id uuid, p_password text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.signups%rowtype; v_biz uuid; d int;
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  select * into s from public.signups where id = p_id and status = 'nueva' for update;
  if not found then raise exception 'SOLICITUD_NO_ENCONTRADA'; end if;
  v_biz := public.platform_create_business(s.slug, s.business, s.email, p_password, 'free');
  perform public.platform_seed_business(v_biz);
  select trial_days into d from public.platform_cfg where id = 1;
  update public.businesses
     set active_until = now() + make_interval(days => coalesce(d, 15)),
         contact = coalesce(contact, '{}'::jsonb) || jsonb_build_object('whatsapp', s.phone),
         ref_by = (select r.id from public.businesses r where r.slug = s.ref and r.id <> v_biz)
   where id = v_biz;
  update public.signups set status = 'aprobada', business_id = v_biz where id = p_id;
  return v_biz;
end $$;

-- Cuántas tiendas trajo cada una (para mostrarle al dueño).
create or replace function public.ref_count(p_business uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when public.is_member(p_business) then (select count(*)::int from public.businesses where ref_by = p_business) else 0 end
$$;
revoke execute on function public.ref_count(uuid) from public, anon;
grant execute on function public.ref_count(uuid) to authenticated;

create or replace function public.mats_offer()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('wa', coalesce(support_wa, ''), 'price', price_month, 'trial', trial_days, 'early', early_pct,
                            'grace', grace_days, 'founder', founder_price, 'slots', founder_slots, 'months', year_months,
                            'left', greatest(0, founder_slots - (select count(*) from public.businesses where founder)),
                            'mp', exists (select 1 from public.platform_secrets where id = 1 and mp_token is not null))
  from public.platform_cfg where id = 1
$$;
