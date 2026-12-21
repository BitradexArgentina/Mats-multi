-- Ronda 14 (Maty, 2026-12-14): borrar tiendas/solicitudes, reservas sin comprobante, nombre sincronizado.

-- =====================================================================
-- 2) Panel maestro: eliminar una tienda (con todo lo suyo) o una solicitud.
-- =====================================================================
create or replace function public.platform_delete_business(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare b public.businesses; v_users uuid[]; v_aca uuid[]; n int := 0;
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  select * into b from public.businesses where id = p_id;
  if not found then return jsonb_build_object('ok', false, 'error', 'NO_EXISTE'); end if;
  -- Dueños/equipo que no tienen otra tienda ni son de Mats: se borran sus usuarios (libera el email).
  select coalesce(array_agg(m.user_id), '{}') into v_users from public.business_members m
   where m.business_id = p_id
     and not exists (select 1 from public.business_members o where o.user_id = m.user_id and o.business_id <> p_id)
     and not exists (select 1 from public.platform_admins a where a.user_id = m.user_id);
  -- Usuarios de esta academia (internos, de esta academia sola).
  select coalesce(array_agg(distinct s.user_id), '{}') into v_aca from public.academia_students s
   join auth.users u on u.id = s.user_id
   where s.business_id = p_id and (u.email like '%@acceso.multimats.app' or u.email like '%@alumnos.multimats.app')
     and not exists (select 1 from public.academia_students o where o.user_id = s.user_id and o.business_id <> p_id);
  perform set_config('mats.internal', '1', true);
  delete from public.signups where business_id = p_id or slug = b.slug;
  update public.businesses set ref_by = null where ref_by = p_id;
  delete from public.businesses where id = p_id;
  delete from auth.users where id = any (v_users || v_aca);
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'slug', b.slug, 'users', n);
end $$;
revoke all on function public.platform_delete_business(uuid) from public, anon;
grant execute on function public.platform_delete_business(uuid) to authenticated;

create or replace function public.platform_delete_signup(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  delete from public.signups where id = p_id and (business_id is null or not exists (select 1 from public.businesses b where b.id = business_id));
  return found;
end $$;
revoke all on function public.platform_delete_signup(uuid) from public, anon;
grant execute on function public.platform_delete_signup(uuid) to authenticated;

-- =====================================================================
-- 4) Nombre del negocio: al cambiarlo, se reemplaza en los textos de la tienda y de su academia.
-- =====================================================================
create or replace function public.name_swap(j jsonb, o text, n text) returns jsonb
language plpgsql immutable set search_path = public as $$
declare t text; eo text; en text;
begin
  if j is null or coalesce(o, '') = '' or length(o) < 4 or o = n then return j; end if;
  t := j::text;
  eo := substr(to_json(o)::text, 2, length(to_json(o)::text) - 2);
  en := substr(to_json(n)::text, 2, length(to_json(n)::text) - 2);
  t := replace(t, eo, en);
  eo := substr(to_json(upper(o))::text, 2, length(to_json(upper(o))::text) - 2);
  en := substr(to_json(upper(n))::text, 2, length(to_json(upper(n))::text) - 2);
  t := replace(t, eo, en);
  return t::jsonb;
end $$;

create or replace function public.biz_name_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.name is not distinct from old.name then return new; end if;
  new.brand := coalesce(public.name_swap(new.brand - 'logo' - 'cover' - 'icon' - 'bgImg', old.name, new.name), '{}'::jsonb)
               || jsonb_strip_nulls(jsonb_build_object('logo', new.brand->'logo', 'cover', new.brand->'cover', 'icon', new.brand->'icon', 'bgImg', new.brand->'bgImg'));
  update public.academia_cfg set val = jsonb_set(val, '{site}', public.name_swap(val->'site', old.name, new.name))
   where business_id = new.id and key = 'state' and val ? 'site';
  return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'trg_biz_name_sync') then
    create trigger trg_biz_name_sync before update of name on public.businesses for each row execute function public.biz_name_sync();
  end if;
end $$;

-- =====================================================================
-- 3) Reservas sin comprobante: aviso a los 15 min y se libera a los 30 (transferencia, sin «Enviar comprobante»).
--    Configurable por tienda en booking.nowa {on, warn, free} (minutos). Nunca toca turnos pagados o confirmados.
-- =====================================================================
alter table public.orders add column if not exists nowa_warn_at timestamptz;
alter table public.orders add column if not exists nowa_free_at timestamptz;
alter table public.orders add column if not exists nowa_mail text; -- 'warn' / 'free' pendiente de mail
-- Solo reservas hechas desde que se prendió la función (al publicar se pone la hora).
alter table public.platform_cfg add column if not exists nowa_since timestamptz;

create or replace function public.nowa_cfg(b jsonb) returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'on', coalesce((b->'nowa'->>'on')::boolean, true),
    'warn', greatest(5, least(240, coalesce((b->'nowa'->>'warn')::int, 15))),
    'free', greatest(10, least(480, coalesce((b->'nowa'->>'free')::int, 30))))
$$;

create or replace function public.bk_nowa_tick() returns int
language plpgsql security definer set search_path = public as $$
declare r record; c jsonb; n int := 0; v_when text; v_wa text;
begin
  for r in
    select o.*, z.name biz_name, z.slug, z.booking, z.tz, z.contact
      from public.orders o join public.businesses z on z.id = o.business_id
     where o.pay_status = 'pendiente' and o.wa_sent_at is null and coalesce(o.pay, 'transfer') = 'transfer'
       and coalesce(o.due, 0) > 0 and o.nowa_free_at is null
       and o.created_at > now() - interval '1 day' and o.created_at < now() - interval '5 minutes'
       and o.created_at >= coalesce((select p.nowa_since from public.platform_cfg p where p.id = 1), 'infinity'::timestamptz)
       and public.biz_live(z.status, z.active_until)
       and exists (select 1 from public.bookings k where k.order_id = o.id and k.status = 'pendiente')
       and not exists (select 1 from public.bookings k where k.order_id = o.id and k.status in ('reservado', 'confirmado'))
     for update of o skip locked
  loop
    c := public.nowa_cfg(r.booking);
    if not (c->>'on')::boolean then continue; end if;
    select to_char(min(k.starts_at) at time zone coalesce(r.tz, 'America/Argentina/Buenos_Aires'), 'DD/MM HH24:MI') into v_when
      from public.bookings k where k.order_id = r.id and k.status = 'pendiente';
    v_wa := regexp_replace(coalesce(r.customer->>'te', ''), '\D', '', 'g');
    if r.created_at < now() - make_interval(mins => (c->>'free')::int) then
      update public.bookings set status = 'vencido' where order_id = r.id and status = 'pendiente';
      update public.orders set pay_status = 'no_pago', nowa_free_at = now(), nowa_mail = 'free' where id = r.id;
      perform public.biz_event(r.business_id, 'reserva', '🔓', 'Turno liberado: ' || coalesce(r.customer->>'n', 'cliente'),
        'No llegó el comprobante en ' || (c->>'free') || ' minutos. El horario del ' || coalesce(v_when, '') || ' quedó libre. Tocá para avisarle por WhatsApp.',
        case when length(v_wa) >= 8 then 'https://wa.me/' || v_wa || '?text=' || replace(replace(
          '¡Hola ' || coalesce(r.customer->>'n', '') || '! Gracias por elegir ' || r.biz_name || '. Como no recibimos el comprobante, el turno del ' || coalesce(v_when, '') ||
          ' quedó disponible para otra persona. Si querés, podés reservar de nuevo acá: https://mats-multi.multimats.workers.dev/' || r.slug, ' ', '%20'), E'\n', '%0A') else null end,
        'nowa-free:' || r.id, true);
      n := n + 1;
    elsif r.nowa_warn_at is null and r.created_at < now() - make_interval(mins => (c->>'warn')::int) then
      update public.orders set nowa_warn_at = now(), nowa_mail = 'warn' where id = r.id;
      perform public.biz_event(r.business_id, 'reserva', '⏳', 'Reserva por liberarse: ' || coalesce(r.customer->>'n', 'cliente'),
        'Todavía no envió el comprobante del turno del ' || coalesce(v_when, '') || '. Si no llega en ' || ((c->>'free')::int - (c->>'warn')::int) || ' minutos, el horario se libera solo.',
        null, 'nowa-warn:' || r.id, true);
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke all on function public.bk_nowa_tick() from public, anon, authenticated;

-- Mails pendientes de reservas sin comprobante (los toma la función mats-recordar).
create or replace function public.nowa_mail_take(p_limit int default 50)
returns table(id uuid, kind text, email text, name text, biz_name text, slug text, token text, tz text, starts_at timestamptz, service text)
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select o.id, o.nowa_mail, o.customer, o.access_token, z.name bn, z.slug sl, z.tz tzz
             from public.orders o join public.businesses z on z.id = o.business_id
            where o.nowa_mail is not null order by o.created_at limit p_limit for update of o skip locked
  loop
    update public.orders set nowa_mail = null where orders.id = r.id;
    if coalesce(r.customer->>'em', '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then continue; end if;
    id := r.id; kind := r.nowa_mail; email := lower(r.customer->>'em'); name := coalesce(r.customer->>'n', '');
    biz_name := r.bn; slug := r.sl; token := r.access_token; tz := coalesce(r.tzz, 'America/Argentina/Buenos_Aires');
    select min(k.starts_at), string_agg(distinct k.service, ' + ') into starts_at, service from public.bookings k where k.order_id = r.id;
    return next;
  end loop;
end $$;
revoke all on function public.nowa_mail_take(int) from public, anon, authenticated;

-- Cada minuto: avisos y liberación; si hay mails, despierta a mats-recordar.
create or replace function public.nowa_cron() returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.bk_nowa_tick() > 0 or exists (select 1 from public.orders where nowa_mail is not null) then
    perform net.http_post(url := replace(c.url, '/mats-push', '/mats-recordar'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret), body := '{"nowa":true}'::jsonb)
      from public.push_cfg c where c.id = 1;
  end if;
end $$;
revoke all on function public.nowa_cron() from public, anon, authenticated;
-- AL PUBLICAR (no antes): supabase/publicar-ronda-14.sql prende el cron y fija nowa_since.

-- Julieta Giovanna: la academia había quedado con el nombre anterior («Julieta Giovanna Academia»).
update public.academia_cfg c set val = jsonb_set(val, '{site}', public.name_swap(val->'site', 'Julieta Giovanna Academia', b.name))
  from public.businesses b where b.id = c.business_id and b.slug = 'julietagiovanna' and c.key = 'state' and b.name <> 'Julieta Giovanna Academia';
