-- La clienta reagenda o cancela sola su turno desde el link de su reserva (Ágora lo tiene; Luciana no).
-- Reglas: interruptor 'reagendar' de la tienda, hasta N horas antes (booking.change_hours, 24 por defecto),
-- máximo 2 cambios por turno, el horario nuevo pasa por las mismas validaciones (bk_slot_ok + bk_guard).
alter table public.bookings add column if not exists moves int not null default 0;

create or replace function public.order_view(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'no', o.no, 'items', o.items, 'total', o.total, 'due', o.due, 'pay', o.pay,
    'pay_status', o.pay_status, 'status', o.status, 'created_at', o.created_at,
    'business', jsonb_build_object('slug', b.slug, 'name', b.name, 'payments', b.payments, 'contact', b.contact,
                                   'brand', b.brand, 'currency', b.currency, 'tz', b.tz, 'booking', b.booking,
                                   'hold', coalesce(nullif(b.booking->>'hold', '')::numeric, 24),
                                   'change_hours', coalesce(nullif(b.booking->>'change_hours', '')::numeric, 24),
                                   'reagendar', coalesce(b.features->>'reagendar', 'true') = 'true'),
    'bookings', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'service', k.service, 's', k.starts_at, 'e', k.ends_at,
                                                              'status', k.status, 'staff', k.staff_id, 'moves', k.moves) order by k.starts_at)
                          from public.bookings k where k.order_id = o.id), '[]'::jsonb))
  from public.orders o join public.businesses b on b.id = o.business_id
  where o.access_token = p_token and length(p_token) >= 32;
$$;

create or replace function public.bk_client_change(p_token text, p_booking uuid, p_start timestamptz)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare o public.orders%rowtype; b public.bookings%rowtype; biz public.businesses%rowtype;
        hrs numeric; dur interval; c record;
begin
  select * into o from public.orders where access_token = p_token and length(p_token) >= 32;
  if not found then raise exception 'RESERVA_NO_ENCONTRADA'; end if;
  select * into b from public.bookings where id = p_booking and order_id = o.id for update;
  if not found then raise exception 'RESERVA_NO_ENCONTRADA'; end if;
  select * into biz from public.businesses where id = o.business_id;
  if coalesce(biz.features->>'reagendar', 'true') <> 'true' then raise exception 'CAMBIOS_DESACTIVADOS'; end if;
  if b.status not in ('pendiente', 'reservado') then raise exception 'TURNO_NO_MODIFICABLE'; end if;
  hrs := coalesce(nullif(biz.booking->>'change_hours', '')::numeric, 24);
  if b.starts_at < now() + make_interval(mins => (hrs * 60)::int) then raise exception 'FUERA_DE_PLAZO: %', hrs; end if;

  if p_start is null then
    update public.bookings set status = 'cancelado', note = trim(note || ' · Cancelado por la clienta') where id = b.id;
  else
    if b.moves >= 2 then raise exception 'MAXIMO_CAMBIOS'; end if;
    dur := b.ends_at - b.starts_at;
    if not public.bk_slot_ok(biz.id, p_start, p_start + dur) then raise exception 'TURNO_NO_DISPONIBLE'; end if;
    begin
      update public.bookings set starts_at = p_start, ends_at = p_start + dur, moves = moves + 1,
             note = trim(note || ' · Reprogramado por la clienta') where id = b.id;
    exception when exclusion_violation then raise exception 'TURNO_OCUPADO';
    end;
  end if;

  -- Aviso push al equipo del negocio.
  select * into c from public.push_cfg where id = 1;
  if found then
    perform net.http_post(url := c.url,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
      body := jsonb_build_object('kind', 'cambio', 'booking', b.id, 'action', case when p_start is null then 'cancel' else 'move' end));
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.bk_client_change(text, uuid, timestamptz) from public;
grant execute on function public.bk_client_change(text, uuid, timestamptz) to anon, authenticated;
