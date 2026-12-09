-- Recordatorio por email a la clienta ~24 h antes del turno (Brevo, gratis hasta 300 por día).
-- Lo dispara cada hora el cron 'mats-recordar' llamando a la función mats-recordar.
alter table public.bookings add column if not exists reminded_at timestamptz;
create index if not exists bookings_remind on public.bookings (starts_at) where status = 'reservado' and reminded_at is null;

-- Turnos para recordar: reservados, que empiezan entre 20 y 28 h, con email, de tiendas con el módulo prendido.
-- Los marca como recordados en el mismo paso (nunca se manda dos veces).
create or replace function public.reminders_take(p_limit int default 200)
returns table (booking uuid, email text, name text, service text, starts_at timestamptz, tz text, biz_name text, slug text,
               address text, whatsapp text, token text)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with picked as (
    select b.id from public.bookings b join public.businesses z on z.id = b.business_id
     where b.status = 'reservado' and b.reminded_at is null
       and b.starts_at between now() + interval '20 hours' and now() + interval '28 hours'
       and coalesce(b.customer->>'em', '') ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
       and public.biz_live(z.status, z.active_until) and public.feat_on(z, 'avisos')
     order by b.starts_at limit p_limit
     for update of b skip locked
  ), marked as (
    update public.bookings b set reminded_at = now() from picked where b.id = picked.id returning b.*
  )
  select m.id, m.customer->>'em', m.customer->>'n', m.service, m.starts_at, z.tz, z.name, z.slug,
         z.contact->>'address', z.contact->>'whatsapp', o.access_token
    from marked m join public.businesses z on z.id = m.business_id
    left join public.orders o on o.id = m.order_id;
end $$;
revoke all on function public.reminders_take(int) from public, anon, authenticated;
grant execute on function public.reminders_take(int) to service_role;

-- Cron cada hora (si no hay clave de Brevo, la función no hace nada).
select cron.schedule('mats-recordar', '7 * * * *', $c$
  select net.http_post(url := replace(c.url, '/mats-push', '/mats-recordar'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret), body := '{}'::jsonb)
  from public.push_cfg c where c.id = 1
$c$);
