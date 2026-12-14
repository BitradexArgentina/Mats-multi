-- Ronda 25: interruptor por plan para sumar profesionales extra (plan_meta.<plan>.extra_off = true lo apaga).
-- Correr al publicar. No borra nada.

create or replace function public.abono_set_extra(p_business uuid, p_n integer)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare v_tier text;
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  if p_n is null or p_n < 0 or p_n > 50 then raise exception 'CANTIDAD'; end if;
  select coalesce(nullif(tier, ''), 'pro') into v_tier from public.businesses where id = p_business;
  -- Si el plan no permite profesionales extra, solo se pueden quitar (nunca sumar).
  if p_n > 0 and coalesce((public.plan_meta() -> v_tier ->> 'extra_off')::boolean, false)
     and p_n > coalesce((select extra_pros from public.businesses where id = p_business), 0) then
    raise exception 'SIN_EXTRAS';
  end if;
  perform set_config('mats.internal', '1', true);
  update public.businesses set extra_pros = p_n where id = p_business;
end $function$;

create or replace function public.plan_buy(p_business text, p_slug text, p_owner text, p_email text, p_phone text, p_tier text, p_extra integer default 0, p_device text default null::text)
 returns jsonb language plpgsql security definer set search_path to 'public', 'extensions'
as $function$
declare v_slug text := lower(trim(p_slug)); v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
        v_email text := lower(trim(coalesce(p_email, ''))); v_pass text; v_biz uuid; v_id uuid; v_extra int := greatest(0, least(50, coalesce(p_extra, 0)));
begin
  if not (public.plan_meta() ? coalesce(p_tier, '')) or coalesce((public.plan_meta() -> p_tier ->> 'price')::numeric, 0) <= 0 then raise exception 'PLAN'; end if;
  -- Plan sin profesionales extra: se ignoran los que vengan.
  if coalesce((public.plan_meta() -> p_tier ->> 'extra_off')::boolean, false) then v_extra := 0; end if;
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
  update public.businesses
     set active_until = now() + interval '3 days', tier = p_tier, extra_pros = v_extra, buy_at = now(),
         contact = coalesce(contact, '{}'::jsonb) || jsonb_build_object('whatsapp', v_phone)
   where id = v_biz;
  insert into public.signups (business, slug, owner, email, phone, status, business_id, device, tier, pass_tmp)
  values (trim(p_business), v_slug, trim(p_owner), v_email, v_phone, 'aprobada', v_biz, left(nullif(trim(coalesce(p_device, '')), ''), 80), p_tier, v_pass)
  returning id into v_id;
  perform public.signup_mail_send(v_id);
  return jsonb_build_object('ok', true, 'slug', v_slug, 'id', v_biz, 'email', v_email, 'pass', v_pass, 'amount', public.abono_price(v_biz));
end $function$;

-- Cupo diario de mails (Brevo gratis = 300 por día para TODO Multi Mats).
-- Los importantes (accesos, claves, recordatorios, confirmaciones) salen siempre.
-- Los de venta o aviso (secuencia de la prueba, bajas) frenan al llegar a 200 en el día y siguen al otro día.
create table if not exists public.mail_day (
  day date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date,
  kind text not null,
  n int not null default 0,
  primary key (day, kind)
);
alter table public.mail_day enable row level security;

create or replace function public.mail_take(p_kind text, p_prio boolean default true)
 returns boolean language plpgsql security definer set search_path to 'public'
as $function$
declare v_day date := (now() at time zone 'America/Argentina/Buenos_Aires')::date; v_total int;
begin
  -- Solo las funciones de mails (clave de servidor) pueden contar envíos.
  if coalesce(auth.role(), '') <> 'service_role' then return true; end if;
  select coalesce(sum(n), 0) into v_total from public.mail_day where day = v_day;
  if not coalesce(p_prio, true) and v_total >= 200 then return false; end if;
  insert into public.mail_day (day, kind, n) values (v_day, left(coalesce(p_kind, 'otro'), 30), 1)
  on conflict (day, kind) do update set n = public.mail_day.n + 1;
  return true;
end $function$;
grant execute on function public.mail_take(text, boolean) to service_role;

-- Para el panel maestro: mails enviados hoy y en los últimos 7 días.
create or replace function public.mail_usage()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare v_day date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  return jsonb_build_object(
    'today', (select coalesce(sum(n), 0) from public.mail_day where day = v_day),
    'kinds', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from public.mail_day where day = v_day),
    'week', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'n', t) order by d), '[]'::jsonb)
             from (select day d, sum(n) t from public.mail_day where day > v_day - 7 group by day) x));
end $function$;
grant execute on function public.mail_usage() to authenticated;
