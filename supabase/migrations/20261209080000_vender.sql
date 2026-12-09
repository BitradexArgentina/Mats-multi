-- Para vender Multi Mats: precio y prueba gratis en la página principal, solicitudes de alta
-- que Mats aprueba con un toque, y cobro del abono mensual con la cuenta de Mercado Pago de Mats.

alter table public.platform_cfg add column if not exists price_month numeric;
alter table public.platform_cfg add column if not exists trial_days int not null default 15;
alter table public.platform_cfg add column if not exists plan_days int not null default 30;

-- Clave de Mercado Pago de Mats (para cobrar los abonos). Sin políticas: solo funciones.
create table if not exists public.platform_secrets (id int primary key check (id = 1), mp_token text, updated_at timestamptz default now());
alter table public.platform_secrets enable row level security;
insert into public.platform_secrets (id) values (1) on conflict do nothing;

-- Datos públicos para la página de venta (sin nada secreto).
create or replace function public.mats_offer()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('wa', coalesce(support_wa, ''), 'price', price_month, 'trial', trial_days,
                            'mp', exists (select 1 from public.platform_secrets where id = 1 and mp_token is not null))
  from public.platform_cfg where id = 1
$$;

create or replace function public.platform_set_mp(p_token text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  if p_token is not null and p_token !~ '^APP_USR-[A-Za-z0-9_-]{20,200}$' then raise exception 'CLAVE_INVALIDA'; end if;
  update public.platform_secrets set mp_token = p_token, updated_at = now() where id = 1;
  return p_token is not null;
end $$;
revoke all on function public.platform_set_mp(text) from public, anon;
grant execute on function public.platform_set_mp(text) to authenticated;
grant execute on function public.mats_offer() to anon, authenticated;

-- Solicitudes de alta (prueba gratis). Las ve y aprueba solo Mats.
create table if not exists public.signups (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  business text not null,
  slug text not null,
  owner text not null,
  email text not null,
  phone text not null,
  city text,
  status text not null default 'nueva' check (status in ('nueva', 'aprobada', 'descartada')),
  business_id uuid references public.businesses(id) on delete set null
);
create index if not exists signups_created on public.signups (created_at desc);
alter table public.signups enable row level security;
create policy "signups: plataforma lee" on public.signups for select using (public.is_platform_admin());
create policy "signups: plataforma edita" on public.signups for update using (public.is_platform_admin());

create or replace function public.signup_request(p_business text, p_slug text, p_owner text, p_email text, p_phone text, p_city text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_slug text := lower(trim(p_slug)); v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
        v_email text := lower(trim(coalesce(p_email, '')));
begin
  if length(trim(coalesce(p_business, ''))) not between 2 and 60 or length(trim(coalesce(p_owner, ''))) not between 2 and 60 then
    raise exception 'FALTAN_DATOS';
  end if;
  if v_slug !~ '^[a-z0-9]([a-z0-9-]{1,28})[a-z0-9]$' or v_slug in ('admin', 'plataforma', 'login', 'pedido', 'empezar', 'api', 'cal', 'auth', 'restablecer') then
    raise exception 'LINK_INVALIDO';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 120 then raise exception 'EMAIL_INVALIDO'; end if;
  if length(v_phone) not between 8 and 15 then raise exception 'TELEFONO_INVALIDO'; end if;
  if exists (select 1 from public.businesses where slug = v_slug)
     or exists (select 1 from public.signups where slug = v_slug and status = 'nueva') then
    raise exception 'LINK_USADO';
  end if;
  -- Freno anti abuso: 2 por email/teléfono por día y 40 por hora en total.
  if (select count(*) from public.signups where (email = v_email or phone = v_phone) and created_at > now() - interval '1 day') >= 2
     or (select count(*) from public.signups where created_at > now() - interval '1 hour') >= 40 then
    raise exception 'DEMASIADAS_SOLICITUDES';
  end if;
  insert into public.signups (business, slug, owner, email, phone, city)
  values (trim(p_business), v_slug, trim(p_owner), v_email, v_phone, nullif(left(trim(coalesce(p_city, '')), 60), ''));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.signup_request(text, text, text, text, text, text) from public;
grant execute on function public.signup_request(text, text, text, text, text, text) to anon, authenticated;

-- Mats aprueba: crea la tienda con contenido de muestra y X días de prueba.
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
         contact = coalesce(contact, '{}'::jsonb) || jsonb_build_object('whatsapp', s.phone)
   where id = v_biz;
  update public.signups set status = 'aprobada', business_id = v_biz where id = p_id;
  return v_biz;
end $$;
revoke all on function public.platform_approve_signup(uuid, text) from public, anon;
grant execute on function public.platform_approve_signup(uuid, text) to authenticated;

-- Abonos pagados por Mercado Pago (uno por pago, nunca dos veces).
create table if not exists public.plan_payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  mp_payment text not null unique,
  amount numeric not null,
  days int not null,
  created_at timestamptz not null default now()
);
create index if not exists plan_payments_biz on public.plan_payments (business_id, created_at desc);
alter table public.plan_payments enable row level security;
create policy "plan_payments: dueño y plataforma leen" on public.plan_payments for select
  using (public.is_owner(business_id) or public.is_platform_admin());

create or replace function public.abono_confirm(p_biz uuid, p_payment text, p_amount numeric)
returns text language plpgsql security definer set search_path = public as $$
declare c public.platform_cfg%rowtype;
begin
  select * into c from public.platform_cfg where id = 1;
  if c.price_month is null or p_amount + 0.5 < c.price_month then return 'monto_menor'; end if;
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
revoke all on function public.abono_confirm(uuid, text, numeric) from public, anon, authenticated;
grant execute on function public.abono_confirm(uuid, text, numeric) to service_role;
