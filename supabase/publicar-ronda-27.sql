-- Ronda 27: mail de confirmación del turno (cliente) y aviso de vencimiento del plan (dueño, 3 días antes).
-- No borra nada. Los mails los manda la función mats-recordar.

alter table public.bookings add column if not exists conf_mail_at timestamptz;
alter table public.businesses add column if not exists exp_mail_for timestamptz;

-- Los turnos ya confirmados antes de esta ronda no reciben el mail (solo los nuevos).
update public.bookings set conf_mail_at = coalesce(confirmed_at, now())
 where conf_mail_at is null and status = 'reservado';

-- Turnos confirmados que todavía no recibieron su mail: uno por pedido (junta los turnos del mismo pedido).
create or replace function public.conf_mail_take(p_limit integer default 50)
 returns table(email text, name text, biz_name text, slug text, tz text, address text, token text, booking uuid, items jsonb)
 language plpgsql security definer set search_path to 'public'
as $function$
begin
  -- Solo la función de mails (clave de servidor): tiene emails de clientes.
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'NO_AUTORIZADO'; end if;
  return query
  with picked as (
    -- Se marcan todos los recién confirmados (aunque no tengan email) para que el cron no vuelva a llamar.
    select b.id from public.bookings b
     where b.status = 'reservado' and b.conf_mail_at is null
       and b.confirmed_at > now() - interval '1 day' and b.starts_at > now()
     order by b.confirmed_at limit p_limit
     for update of b skip locked
  ), marked as (
    update public.bookings b set conf_mail_at = now() from picked where b.id = picked.id returning b.*
  )
  select lower(min(m.customer->>'em')), min(m.customer->>'n'), min(z.name), min(z.slug),
         coalesce(min(z.tz), 'America/Argentina/Buenos_Aires'), min(z.contact->>'address'), min(o.access_token),
         (array_agg(m.id order by m.starts_at))[1],
         jsonb_agg(jsonb_build_object('service', m.service, 'starts_at', m.starts_at) order by m.starts_at)
    from marked m join public.businesses z on z.id = m.business_id
    left join public.orders o on o.id = m.order_id
   where coalesce(m.customer->>'em', '') ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
     and public.biz_live(z.status, z.active_until) and public.feat_on(z, 'avisos')
   group by coalesce(m.order_id, m.id);
end $function$;

-- Planes pagos que vencen en 3 días o menos: un aviso por vencimiento (si renueva, el próximo vuelve a avisar).
create or replace function public.exp_mail_take()
 returns table(slug text, name text, active_until timestamptz, tz text, email text, amount numeric, plan text)
 language plpgsql security definer set search_path to 'public'
as $function$
declare r record;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'NO_AUTORIZADO'; end if;
  perform set_config('mats.internal', '1', true);
  for r in select b.* from public.businesses b
            where b.status = 'active' and b.plan <> 'free' and b.slug <> 'demo'
              and b.active_until > now() and b.active_until <= now() + interval '3 days'
              and b.exp_mail_for is distinct from b.active_until
            for update skip locked
  loop
    update public.businesses set exp_mail_for = r.active_until where id = r.id;
    select au.email::text into email from public.business_members m join auth.users au on au.id = m.user_id
     where m.business_id = r.id and m.role = 'owner'
       and not exists (select 1 from public.platform_admins pa where pa.user_id = m.user_id)
     order by m.created_at limit 1;
    if email is null then continue; end if;
    slug := r.slug; name := r.name; active_until := r.active_until; tz := coalesce(r.tz, 'America/Argentina/Buenos_Aires');
    amount := public.abono_price(r.id);
    plan := coalesce(public.plan_meta() -> coalesce(nullif(r.tier, ''), 'pro') ->> 'label', 'tu plan');
    return next;
  end loop;
end $function$;

-- El cron de cada minuto también avisa a mats-recordar cuando hay turnos recién confirmados.
create or replace function public.nowa_cron()
 returns void language plpgsql security definer set search_path to 'public'
as $function$
begin
  if public.bk_nowa_tick() > 0 or exists (select 1 from public.orders where nowa_mail is not null) then
    perform net.http_post(url := replace(c.url, '/mats-push', '/mats-recordar'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret), body := '{"nowa":true}'::jsonb)
      from public.push_cfg c where c.id = 1;
  end if;
  if exists (select 1 from public.bookings where status = 'reservado' and conf_mail_at is null
              and confirmed_at > now() - interval '1 day' and starts_at > now()) then
    perform net.http_post(url := replace(c.url, '/mats-push', '/mats-recordar'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret), body := '{"conf":true}'::jsonb)
      from public.push_cfg c where c.id = 1;
  end if;
end $function$;
