-- CORRER AL PUBLICAR (junto con desplegar mats-recordar nueva).
-- Ronda 24: el cliente confirma su turno con un toque desde el recordatorio por email.
alter table public.bookings add column if not exists client_ok_at timestamptz;

create or replace function public.bk_client_ok(p_token text, p_booking uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare o public.orders%rowtype; b public.bookings%rowtype; z text;
begin
  select * into o from public.orders where access_token = p_token and length(p_token) >= 32;
  if not found then raise exception 'RESERVA_NO_ENCONTRADA'; end if;
  select * into b from public.bookings where id = p_booking and order_id = o.id for update;
  if not found then raise exception 'RESERVA_NO_ENCONTRADA'; end if;
  if b.status not in ('pendiente', 'reservado') then return jsonb_build_object('ok', false, 'status', b.status); end if;
  if b.client_ok_at is null then
    update public.bookings set client_ok_at = now() where id = b.id;
    select coalesce(tz, 'America/Argentina/Buenos_Aires') into z from public.businesses where id = b.business_id;
    perform public.biz_event(b.business_id, 'confirma', '✅',
      coalesce(nullif(split_part(b.customer->>'n', ' ', 1), ''), 'Un cliente') || ' confirmó que viene',
      b.service || ' · ' || to_char(b.starts_at at time zone z, 'DD/MM HH24:MI') || ' h',
      '', 'ok:' || b.id::text, true);
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.bk_client_ok(text, uuid) from public;
grant execute on function public.bk_client_ok(text, uuid) to anon, authenticated;

-- Plan de entrada «Solo» (1 profesional). Precio: el que eligió Maty (se cambia en /plataforma → Planes).
update public.platform_cfg set
  plan_meta = plan_meta || jsonb_build_object('solo', jsonb_build_object(
    'label', 'Solo', 'price', 14900, 'order', 0, 'pros', 1, 'pro_price', 8000, 'max_turnos', 200,
    'hint', 'Para quien trabaja solo y vive de sus turnos.',
    'bullets', jsonb_build_array('Recordatorio por email 24 h antes y confirmación en un toque', 'Hasta 200 turnos por mes', 'Sin comisión por turno: cobrás el 100%'))),
  plans = plans || jsonb_build_object('solo', jsonb_build_array('turnero','fotos','mp_auto','reagendar','push','diseno','semana','clientes','avisos','cobros')),
  updated_at = now()
 where id = 1 and not (plan_meta ? 'solo');

-- Límite de turnos por mes según el plan (plan_meta.<plan>.max_turnos, 0 o vacío = sin límite). Cuida la base gratis.
create or replace function public.bk_month_cap() returns trigger
language plpgsql security definer set search_path = public as $$
declare z public.businesses%rowtype; lim int; n int; t0 timestamptz;
begin
  if new.status not in ('pendiente', 'reservado') then return new; end if;
  select * into z from public.businesses where id = new.business_id;
  lim := coalesce(nullif(public.plan_meta() -> public.plan_key(z) ->> 'max_turnos', '')::int, 0);
  if lim <= 0 then return new; end if;
  t0 := date_trunc('month', now() at time zone coalesce(z.tz, 'America/Argentina/Buenos_Aires')) at time zone coalesce(z.tz, 'America/Argentina/Buenos_Aires');
  select count(*) into n from public.bookings
   where business_id = new.business_id and created_at >= t0 and status in ('pendiente', 'reservado', 'completado');
  if n >= lim then raise exception 'LIMITE_TURNOS'; end if;
  return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'bk_month_cap' and tgrelid = 'public.bookings'::regclass) then
    create trigger bk_month_cap before insert on public.bookings for each row execute function public.bk_month_cap();
  end if;
end $$;
