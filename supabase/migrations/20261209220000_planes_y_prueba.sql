-- 4 planes pagos (editables por Mats: nombre, precio y módulos) + prueba gratis automática con freno por teléfono y dispositivo.
-- businesses.plan sigue siendo 'free' (prueba) o 'pro' (pagando). businesses.tier dice QUÉ plan pago tiene o eligió.

alter table public.businesses add column if not exists tier text not null default 'pro';
alter table public.platform_cfg add column if not exists plan_meta jsonb not null default '{}'::jsonb;
alter table public.signups add column if not exists device text;
alter table public.signups add column if not exists tier text;
alter table public.signups add column if not exists pass_tmp text;
alter table public.signups add column if not exists mail_at timestamptz;
alter table public.signups add column if not exists mail_tries int not null default 0;
create index if not exists signups_phone10 on public.signups (right(phone, 10));
create index if not exists signups_device on public.signups (device);

-- Nombres, precios y textos de fábrica (Mats los cambia en Panel maestro > Planes).
update public.platform_cfg set plan_meta = '{
  "inicial":  {"label":"Esencial",     "price":45000,  "hint":"Tu tienda de turnos online lista para vender.", "order":1},
  "pro":      {"label":"Profesional",  "price":89000,  "hint":"Todo para el negocio que ya tiene clientela.",  "order":2},
  "academia": {"label":"Academia",     "price":79000,  "hint":"Vendé tus cursos con campus y certificado, sin tienda de turnos.", "order":3},
  "total":    {"label":"Studio Total", "price":169000, "hint":"Tienda profesional y academia completa, todo junto.", "order":4}
}'::jsonb where id = 1 and plan_meta = '{}'::jsonb;

update public.platform_cfg set plans = jsonb_build_object(
  'free', '["turnero","fotos","reagendar","push","diseno","semana","clientes","academia"]'::jsonb,
  'inicial', '["turnero","fotos","reagendar","push","diseno","semana","clientes","cumple","cobros","soporte","backups","frases"]'::jsonb,
  'pro', '["turnero","fotos","mp_auto","reagendar","semana","espera","sobreturno","retoque","clientes","cumple","noshow","fidelidad","cupones","giftcards","cobros","stats","diseno","trabajos","studio","promo","invitados","musica","frases","soporte","backups","push","avisos","gcal"]'::jsonb,
  'academia', '["fotos","mp_auto","diseno","soporte","backups","push","academia"]'::jsonb,
  'total', '["turnero","fotos","mp_auto","reagendar","semana","espera","sobreturno","retoque","clientes","cumple","noshow","fidelidad","cupones","giftcards","cobros","stats","diseno","trabajos","studio","promo","invitados","musica","frases","soporte","backups","push","avisos","gcal","academia"]'::jsonb
) where id = 1 and (plans = '{}'::jsonb or plans is null);

-- Qué lista de módulos usa una tienda: la de la prueba o la de su plan pago.
create or replace function public.plan_key(biz public.businesses)
returns text language sql stable set search_path = '' as $$
  select case when biz.plan = 'free' then 'free' else coalesce(nullif(biz.tier, ''), 'pro') end
$$;

create or replace function public.feat_on(biz public.businesses, k text)
returns boolean language sql stable set search_path = '' as $$
  select coalesce(
    (biz.features->>k)::boolean,
    case
      when k like 'aca\_%' then true
      when jsonb_typeof(public.plan_defaults()->public.plan_key(biz)) = 'array' then (public.plan_defaults()->public.plan_key(biz)) ? k
      when biz.plan = 'pro' then true
      else k = any (array['turnero','fotos','reagendar','push','diseno'])
    end)
$$;

-- Solo la plataforma cambia el plan (tier incluido).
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
    or new.max_courses is distinct from old.max_courses) then
    raise exception 'SOLO_PLATAFORMA';
  end if;
  return new;
end $$;

create or replace function public.plan_meta()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select plan_meta from public.platform_cfg where id = 1), '{}'::jsonb)
$$;
grant execute on function public.plan_meta() to anon, authenticated;

create or replace function public.platform_set_plan_meta(p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  if jsonb_typeof(p) <> 'object' then raise exception 'DATOS'; end if;
  update public.platform_cfg set plan_meta = p, updated_at = now() where id = 1;
end $$;

-- Precio: el del plan elegido (si Mats lo cargó) o el precio general.
create or replace function public.abono_price(p_biz uuid)
returns numeric language sql stable security definer set search_path = public as $$
  with x as (
    select b.*, c.early_pct, c.founder_price, c.founder_slots,
      coalesce((c.plan_meta -> coalesce(nullif(b.tier, ''), 'pro') ->> 'price')::numeric, c.price_month) as list,
      (c.founder_price is not null and (b.founder or (select count(*) from public.businesses f where f.founder) < c.founder_slots)) as is_f
    from public.businesses b, public.platform_cfg c where b.id = p_biz and c.id = 1)
  select case when x.list is null then null
              when x.plan = 'free' and x.early_pct > 0 and x.active_until is not null and x.active_until > now()
              then round(base * (100 - x.early_pct) / 100) else base end
  from x, lateral (select case when x.is_f then least(x.founder_price, x.list) else x.list end as base) p
$$;

create or replace function public.abono_quote(p_business uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when public.is_member(p_business) then jsonb_build_object(
    'month', public.abono_price(p_business),
    'year', public.abono_price(p_business) * c.year_months,
    'list', coalesce((c.plan_meta -> coalesce(nullif(b.tier, ''), 'pro') ->> 'price')::numeric, c.price_month),
    'early', c.early_pct, 'months', c.year_months, 'grace', c.grace_days,
    'founder', c.founder_price is not null and public.abono_price(p_business) <= c.founder_price,
    'days', c.plan_days, 'tier', coalesce(nullif(b.tier, ''), 'pro'), 'plans', c.plan_meta) else null end
  from public.platform_cfg c, public.businesses b where c.id = 1 and b.id = p_business
$$;

-- El dueño elige qué plan pagar mientras está en prueba o vencido (para subir de plan estando activo, habla con Mats).
create or replace function public.abono_set_tier(p_business uuid, p_tier text)
returns void language plpgsql security definer set search_path = public as $$
declare b public.businesses%rowtype;
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  if not (public.plan_meta() ? p_tier) then raise exception 'PLAN'; end if;
  select * into b from public.businesses where id = p_business;
  if b.plan <> 'free' and public.biz_live(b.status, b.active_until) and not public.is_platform_admin() then raise exception 'HABLAR_CON_MATS'; end if;
  perform set_config('mats.internal', '1', true);
  update public.businesses set tier = p_tier where id = p_business;
end $$;
revoke all on function public.abono_set_tier(uuid, text) from public, anon;
grant execute on function public.abono_set_tier(uuid, text) to authenticated;

create or replace function public.abono_paid(p_biz uuid, p_payment text, p_amount numeric, p_year boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare c public.platform_cfg%rowtype; v_min numeric; v_days int; b public.businesses%rowtype; v_founder boolean;
begin
  select * into c from public.platform_cfg where id = 1;
  select * into b from public.businesses where id = p_biz for update;
  if not found or public.abono_price(p_biz) is null then return 'monto_menor'; end if;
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
  if b.ref_by is not null and not exists (select 1 from public.plan_payments where business_id = p_biz and ref_paid) then
    update public.businesses set active_until = greatest(now(), coalesce(active_until, now())) + make_interval(days => c.plan_days), status = 'active'
     where id = b.ref_by;
    update public.plan_payments set ref_paid = true where business_id = p_biz and mp_payment = p_payment;
  end if;
  return 'ok';
end $$;

-- Alta de tienda sin chequeo de permisos (solo la usan funciones internas).
create or replace function public.biz_create_core(p_slug text, p_name text, p_email text, p_password text, p_plan text default 'free')
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare v_biz uuid; v_uid uuid; v_email text := lower(trim(p_email));
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'EMAIL_INVALIDO'; end if;
  insert into public.businesses (slug, name, plan, brand)
  values (lower(trim(p_slug)), trim(p_name), coalesce(p_plan, 'free'), '{"primary": "#d4aa55", "theme": "dark"}'::jsonb)
  returning id into v_biz;
  select id into v_uid from auth.users where lower(email) = v_email limit 1;
  if v_uid is null then
    if coalesce(length(p_password), 0) < 8 then raise exception 'CLAVE_CORTA'; end if;
    v_uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
      extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true), 'email', v_uid::text, now(), now(), now());
  end if;
  insert into public.business_members (business_id, user_id, role) values (v_biz, v_uid, 'owner') on conflict do nothing;
  return v_biz;
end $$;
revoke all on function public.biz_create_core(text, text, text, text, text) from public, anon, authenticated;


-- Tienda nueva con logo, banner y 4 servicios de muestra (sin chequeo: solo funciones internas).
create or replace function public.seed_core(p_business uuid)
returns void language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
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
      (1, 'Lifting de pestañas', 'Pestañas', 'Curvatura natural que dura semanas', E'Eleva y curva tus pestañas naturales sin extensiones.\n## Qué incluye\nLifting, tinte y nutrición.\n## Cuidados después\nNo mojar ni maquillar las pestañas por 24 horas.', 18000, 60),
      (2, 'Perfilado de cejas', 'Cejas', 'Diseño según la forma de tu rostro', E'Diseño y perfilado con pinza y cera para una mirada prolija.\n## Qué incluye\nVisagismo, perfilado y retoque.', 12000, 45),
      (3, 'Esmaltado semipermanente', 'Uñas', 'Brillo y color que dura hasta 3 semanas', E'Manos prolijas con esmaltado de larga duración.\n## Qué incluye\nLimado, cutículas y esmaltado semipermanente.', 15000, 60),
      (4, 'Limpieza facial profunda', 'Piel', 'Piel limpia, luminosa y renovada', E'Limpieza con extracción, exfoliación y máscara según tu tipo de piel.\n## Antes del turno\nVenir sin maquillaje.', 25000, 75)
    ) as x(ord, name, cat, short, descr, price, dur)
   where x.ord <= n
   order by x.ord;
end $$;
revoke all on function public.seed_core(uuid) from public, anon, authenticated;

-- Mail de bienvenida con los accesos (función mats-prueba, modo "bienvenida").
create or replace function public.signup_mail_send(p_id uuid)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare c record;
begin
  select * into c from public.push_cfg where id = 1;
  if not found then return; end if;
  perform net.http_post(url := replace(c.url, '/mats-push', '/mats-prueba'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
    body := jsonb_build_object('signup', p_id), timeout_milliseconds := 20000);
exception when others then null;
end $$;
revoke all on function public.signup_mail_send(uuid) from public, anon, authenticated;

-- Prueba gratis automática: crea la tienda al instante y manda los accesos por mail.
-- Una sola prueba por teléfono (últimos 10 dígitos), por email y por dispositivo.
create or replace function public.signup_trial(p_business text, p_slug text, p_owner text, p_email text, p_phone text,
  p_city text default null, p_ref text default null, p_device text default null, p_tier text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_slug text := lower(trim(p_slug)); v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
        v_email text := lower(trim(coalesce(p_email, ''))); v_dev text := left(nullif(trim(coalesce(p_device, '')), ''), 80);
        v_tier text := case when public.plan_meta() ? coalesce(p_tier, '') then p_tier else 'pro' end;
        v_pass text; v_biz uuid; v_id uuid; d int;
begin
  if length(trim(coalesce(p_business, ''))) not between 2 and 60 or length(trim(coalesce(p_owner, ''))) not between 2 and 60 then raise exception 'FALTAN_DATOS'; end if;
  if v_slug !~ '^[a-z0-9]([a-z0-9-]{1,28})[a-z0-9]$' or v_slug in ('admin','plataforma','login','pedido','empezar','api','cal','auth','restablecer','salir','precios','ayuda') then raise exception 'LINK_INVALIDO'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 120 then raise exception 'EMAIL_INVALIDO'; end if;
  if length(v_phone) not between 8 and 15 then raise exception 'TELEFONO_INVALIDO'; end if;
  if (select count(*) from public.signups where created_at > now() - interval '1 hour') >= 40 then raise exception 'DEMASIADAS_SOLICITUDES'; end if;
  -- Ya usó la prueba: mismo teléfono, mismo email, mismo dispositivo o ya es dueño de una tienda.
  if exists (select 1 from public.signups s where right(s.phone, 10) = right(v_phone, 10))
     or exists (select 1 from public.businesses b where right(regexp_replace(coalesce(b.contact->>'whatsapp', ''), '\D', '', 'g'), 10) = right(v_phone, 10) and length(right(v_phone, 10)) >= 8)
     then raise exception 'TELEFONO_USADO'; end if;
  if exists (select 1 from public.signups s where s.email = v_email)
     or exists (select 1 from auth.users u where lower(u.email) = v_email)
     then raise exception 'EMAIL_USADO'; end if;
  if v_dev is not null and exists (select 1 from public.signups s where s.device = v_dev) then raise exception 'DISPOSITIVO_USADO'; end if;
  if exists (select 1 from public.businesses where slug = v_slug) or exists (select 1 from public.signups where slug = v_slug and status = 'nueva') then raise exception 'LINK_USADO'; end if;

  perform set_config('mats.internal', '1', true);
  v_pass := 'Mats-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
  v_biz := public.biz_create_core(v_slug, trim(p_business), v_email, v_pass, 'free');
  perform public.seed_core(v_biz);
  select trial_days into d from public.platform_cfg where id = 1;
  update public.businesses
     set active_until = now() + make_interval(days => coalesce(d, 15)), tier = v_tier,
         contact = coalesce(contact, '{}'::jsonb) || jsonb_build_object('whatsapp', v_phone),
         ref_by = (select r.id from public.businesses r where r.slug = lower(trim(coalesce(p_ref, ''))) and r.id <> v_biz)
   where id = v_biz;
  insert into public.signups (business, slug, owner, email, phone, city, status, business_id, ref, device, tier, pass_tmp)
  values (trim(p_business), v_slug, trim(p_owner), v_email, v_phone, nullif(left(trim(coalesce(p_city, '')), 60), ''),
          'aprobada', v_biz, nullif(lower(trim(coalesce(p_ref, ''))), ''), v_dev, v_tier, v_pass)
  returning id into v_id;
  perform public.signup_mail_send(v_id);
  return jsonb_build_object('ok', true, 'slug', v_slug, 'days', coalesce(d, 15));
end $$;
revoke all on function public.signup_trial(text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.signup_trial(text, text, text, text, text, text, text, text, text) to anon, authenticated;

-- La función mats-prueba toma los datos del mail de bienvenida (y borra la clave al tomarla).
create or replace function public.signup_mail_take(p_id uuid)
returns table(email text, owner text, business text, slug text, pass text, days int)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with o as (select s.id, s.email, s.owner, s.business, s.slug, s.pass_tmp from public.signups s
              where s.id = p_id and s.mail_at is null and s.pass_tmp is not null for update),
       u as (update public.signups s set mail_at = now(), pass_tmp = null from o where s.id = o.id returning s.id)
  select o.email, o.owner, o.business, o.slug, o.pass_tmp, (select c.trial_days from public.platform_cfg c where c.id = 1)
    from o join u on u.id = o.id;
end $$;
revoke all on function public.signup_mail_take(uuid) from public, anon, authenticated;

create or replace function public.signup_mail_fail(p_id uuid, p_pass text)
returns void language sql security definer set search_path = public as $$
  update public.signups set mail_at = null, pass_tmp = p_pass, mail_tries = mail_tries + 1 where id = p_id
$$;
revoke all on function public.signup_mail_fail(uuid, text) from public, anon, authenticated;

-- El cron de reintentos de mails también reintenta las bienvenidas que fallaron.
create or replace function public.aca_mail_retry()
returns int language plpgsql security definer set search_path = public, extensions as $$
declare c record; s record; n int := 0;
begin
  select * into c from public.push_cfg where id = 1;
  if not found then return 0; end if;
  for s in select distinct student_id from public.academia_mail
    where sent_at is null and tries < 10 and created_at < now() - interval '2 minutes' and created_at > now() - interval '3 days'
  loop
    update public.academia_mail set tries = tries + 1 where student_id = s.student_id and sent_at is null;
    perform net.http_post(url := replace(c.url, '/mats-push', '/mats-aca-mail'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
      body := jsonb_build_object('student', s.student_id), timeout_milliseconds := 20000);
    n := n + 1;
  end loop;
  for s in select id from public.signups where mail_at is null and pass_tmp is not null and mail_tries < 10
    and created_at < now() - interval '2 minutes' and created_at > now() - interval '3 days'
  loop
    update public.signups set mail_tries = mail_tries + 1 where id = s.id;
    perform public.signup_mail_send(s.id);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.aca_mail_retry() from public, anon, authenticated;

-- Seguimiento: también trae el plan elegido (versión nueva; la vieja queda para el código anterior).
create or replace function public.trial_targets_v2()
returns table(id uuid, slug text, name text, created_at timestamptz, active_until timestamptz, turnos integer, email text, sent text[], tier text, servicios integer, logo boolean)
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
  where b.plan = 'free' and b.slug <> 'demo' and b.active_until is not null and b.active_until > now() - interval '9 days'
$$;
revoke all on function public.trial_targets_v2() from public, anon, authenticated;
