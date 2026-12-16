-- Ronda 32 (2026-12-15). Sin DROP ni DELETE ni REVOKE: se puede correr más de una vez.

-- 1 y 2) Reprogramación: guarda el horario anterior y permite volver a confirmar asistencia.
alter table public.bookings add column if not exists moved_from timestamptz;
alter table public.bookings add column if not exists moved_at timestamptz;

create or replace function public.bk_moved()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if new.starts_at is distinct from old.starts_at and new.status in ('pendiente', 'reservado') and old.status in ('pendiente', 'reservado')
     and new.starts_at > now() then
    new.move_mail_due := now();
    new.reminded_at := null;
    -- Pedido Maty: el cliente confirma una sola vez por horario; si cambia el turno, vuelve a confirmar.
    new.client_ok_at := null;
    new.moved_from := old.starts_at;
    new.moved_at := now();
  end if;
  return new;
end $function$;

create or replace function public.bk_client_ok(p_token text, p_booking uuid)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $function$
declare o public.orders%rowtype; b public.bookings%rowtype; z text;
begin
  select * into o from public.orders where access_token = p_token and length(p_token) >= 32;
  if not found then raise exception 'RESERVA_NO_ENCONTRADA'; end if;
  select * into b from public.bookings where id = p_booking and order_id = o.id for update;
  if not found then raise exception 'RESERVA_NO_ENCONTRADA'; end if;
  if b.status not in ('pendiente', 'reservado') then return jsonb_build_object('ok', false, 'status', b.status); end if;
  if b.client_ok_at is not null then return jsonb_build_object('ok', true, 'already', true); end if;
  update public.bookings set client_ok_at = now() where id = b.id;
  select coalesce(tz, 'America/Argentina/Buenos_Aires') into z from public.businesses where id = b.business_id;
  -- La clave incluye el horario: después de reprogramar, la nueva confirmación avisa de nuevo.
  perform public.biz_event(b.business_id, 'confirma', '✅',
    coalesce(nullif(split_part(b.customer->>'n', ' ', 1), ''), 'Un cliente') || ' confirmó que viene',
    b.service || ' · ' || to_char(b.starts_at at time zone z, 'DD/MM HH24:MI') || ' h',
    '', 'ok:' || b.id::text || case when b.moved_at is null then '' else ':' || extract(epoch from b.starts_at)::bigint end, true);
  return jsonb_build_object('ok', true);
end $function$;

create or replace function public.order_view(p_token text)
returns jsonb language sql stable security definer set search_path to '' as $function$
  select jsonb_build_object(
    'no', o.no, 'items', o.items, 'total', o.total, 'due', o.due, 'pay', o.pay,
    'pay_status', o.pay_status, 'status', o.status, 'created_at', o.created_at,
    'discount', o.discount, 'code', o.code, 'code_kind', o.code_kind,
    'wa', o.wa_sent_at is not null, 'pay_mode', o.pay_mode,
    'cu', jsonb_build_object('n', o.customer->>'n', 'a', o.customer->>'a', 'te', o.customer->>'te', 'em', o.customer->>'em', 'nota', o.customer->>'nota'),
    'cn', nullif(trim(concat_ws(' ', o.customer->>'n', o.customer->>'a')), ''),
    'business', jsonb_build_object('slug', b.slug, 'name', b.name, 'payments', b.payments, 'contact', b.contact,
                                   'brand', b.brand, 'currency', b.currency, 'tz', b.tz, 'booking', b.booking,
                                   'hold', coalesce(nullif(b.booking->>'hold', '')::numeric, 24),
                                   'change_hours', coalesce(nullif(b.booking->>'change_hours', '')::numeric, 24),
                                   'reagendar', coalesce(b.features->>'reagendar', 'true') = 'true',
                                   'codes', public.feat_on(b, 'cupones') or public.feat_on(b, 'giftcards'),
                                   'gcal', public.feat_on(b, 'gcal'), 'self', public.bk_self(b)),
    'bookings', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'service', k.service, 's', k.starts_at, 'e', k.ends_at,
                                                              'status', k.status, 'staff', k.staff_id, 'moves', k.moves, 'item', k.item_id, 'price', k.price, 'due', k.due,
                                                              'ok', k.client_ok_at is not null, 'mf', k.moved_from,
                                                              'pro', (select st.name from public.staff st where st.id = k.staff_id)) order by k.starts_at)
                          from public.bookings k where k.order_id = o.id), '[]'::jsonb))
  from public.orders o join public.businesses b on b.id = o.business_id
  where o.access_token = p_token and length(p_token) >= 32;
$function$;

-- 6) Referidos: el mes de regalo si el invitado paga Esencial (inicial) o más caro (Solo no participa);
--    si quien invita tiene Academia o Studio Total, el invitado debe estar en ese plan o uno superior.
create or replace function public.abono_paid(p_biz uuid, p_payment text, p_amount numeric, p_year boolean default false)
returns text language plpgsql security definer set search_path to 'public' as $function$
declare c public.platform_cfg%rowtype; v_min numeric; v_days int; b public.businesses%rowtype; v_founder boolean; v_tier text;
begin
  select * into c from public.platform_cfg where id = 1;
  select * into b from public.businesses where id = p_biz for update;
  if not found or public.abono_price(p_biz) is null then return 'monto_menor'; end if;
  v_min := public.abono_price(p_biz) * (case when p_year then c.year_months else 1 end);
  if p_payment like 'tr:%' then v_min := round(v_min * (100 - coalesce(c.transfer_pct, 0)) / 100); end if;
  if p_amount + 0.5 < v_min then return 'monto_menor'; end if;
  v_days := case when p_year then 365 else c.plan_days end;
  v_founder := c.founder_pct > 0 and (b.founder or (select count(*) from public.businesses f where f.founder) < c.founder_slots);
  v_tier := coalesce(nullif(b.next_cfg ->> 'tier', ''), nullif(b.tier, ''), 'pro');
  begin
    insert into public.plan_payments (business_id, mp_payment, amount, days) values (p_biz, p_payment, p_amount, v_days);
  exception when unique_violation then return 'ya_pagado';
  end;
  perform set_config('mats.internal', '1', true);
  update public.businesses
     set active_until = (case when plan = 'free' and buy_at is not null then now() else greatest(now(), coalesce(active_until, now())) end) + make_interval(days => v_days),
         status = 'active', plan = 'pro', founder = founder or v_founder,
         tier = coalesce(next_cfg ->> 'tier', tier),
         extra_pros = coalesce((next_cfg ->> 'extra')::int, extra_pros),
         extra_courses = coalesce((next_cfg ->> 'courses')::int, extra_courses),
         paid_extra = coalesce((next_cfg ->> 'extra')::int, extra_pros, 0),
         next_cfg = null, chg = null
   where id = p_biz;
  if b.ref_by is not null and not exists (select 1 from public.plan_payments where business_id = p_biz and ref_paid)
     and coalesce(nullif(c.plan_meta -> v_tier ->> 'price', '')::numeric, 0)
         >= greatest(coalesce(nullif(c.plan_meta -> 'inicial' ->> 'price', '')::numeric, 0),
                     -- Quien invita con Academia o Studio Total necesita un invitado en su mismo plan o superior.
                     coalesce((select nullif(c.plan_meta -> r.tier ->> 'price', '')::numeric from public.businesses r
                                where r.id = b.ref_by and r.tier in ('academia', 'total')), 0)) then
    update public.businesses set active_until = greatest(now(), coalesce(active_until, now())) + make_interval(days => c.plan_days), status = 'active'
     where id = b.ref_by;
    update public.plan_payments set ref_paid = true where business_id = p_biz and mp_payment = p_payment;
  end if;
  perform public.signup_mail_paid(p_biz);
  return 'ok';
end $function$;

-- 7) Armado: precio, extras y términos que define Mats.
alter table public.platform_cfg add column if not exists setup_cfg jsonb not null default '{}'::jsonb;

create or replace function public.setup_info()
returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select coalesce(setup_cfg, '{}'::jsonb) from public.platform_cfg where id = 1;
$function$;
grant execute on function public.setup_info() to anon, authenticated;

create or replace function public.platform_set_setup_cfg(p jsonb)
returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  update public.platform_cfg set setup_cfg = coalesce(p, '{}'::jsonb), updated_at = now() where id = 1;
end $function$;
grant execute on function public.platform_set_setup_cfg(jsonb) to authenticated;

-- 5) Aviso push (con sonido) al panel maestro cuando entra una transferencia para aprobar.
create or replace function public.trg_push_transfer()
returns trigger language plpgsql security definer set search_path to 'public', 'extensions' as $function$
declare c record;
begin
  if new.status = 'pendiente' then
    select * into c from public.push_cfg where id = 1;
    if found then
      perform net.http_post(url := c.url,
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
        body := jsonb_build_object('kind', 'transfer', 'transfer', new.id));
    end if;
  end if;
  return new;
exception when others then
  return new;
end $function$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'push_transfer_on') then
    create trigger push_transfer_on after insert on public.abono_transfers for each row execute function public.trg_push_transfer();
  end if;
end $$;
