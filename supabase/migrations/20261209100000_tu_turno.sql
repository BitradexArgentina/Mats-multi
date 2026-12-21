-- «Tu turno» igual que Luciana Moyano Studio: la clienta cambia o cancela sola según la configuración del local
-- booking.self = {on, h (horas antes), mv (puede cambiar), cx (puede cancelar), mx (máx. cambios, 0 = sin límite), txt (aviso al cancelar)}
create or replace function public.bk_self(biz public.businesses) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('on', coalesce(biz.features->>'reagendar', 'true') = 'true', 'h', coalesce(nullif(biz.booking->>'change_hours', '')::numeric, 24),
                            'mv', true, 'cx', true, 'mx', 1, 'txt', 'Si cancelás el turno, la seña no se devuelve.')
         || coalesce(biz.booking->'self', '{}'::jsonb)
         || case when coalesce(biz.features->>'reagendar', 'true') = 'true' then '{}'::jsonb else '{"on": false}'::jsonb end
$$;

create or replace function public.bk_client_change(p_token text, p_booking uuid, p_start timestamptz)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare o public.orders%rowtype; b public.bookings%rowtype; biz public.businesses%rowtype;
        s jsonb; hrs numeric; mx int; dur interval; c record;
begin
  select * into o from public.orders where access_token = p_token and length(p_token) >= 32;
  if not found then raise exception 'RESERVA_NO_ENCONTRADA'; end if;
  select * into b from public.bookings where id = p_booking and order_id = o.id for update;
  if not found then raise exception 'RESERVA_NO_ENCONTRADA'; end if;
  select * into biz from public.businesses where id = o.business_id;
  s := public.bk_self(biz);
  if coalesce((s->>'on')::boolean, false) = false then raise exception 'CAMBIOS_DESACTIVADOS'; end if;
  if b.status not in ('pendiente', 'reservado') then raise exception 'TURNO_NO_MODIFICABLE'; end if;
  hrs := coalesce(nullif(s->>'h', '')::numeric, 24);
  if b.starts_at < now() + make_interval(mins => (hrs * 60)::int) then raise exception 'FUERA_DE_PLAZO: %', hrs; end if;

  if p_start is null then
    if coalesce((s->>'cx')::boolean, true) = false then raise exception 'CAMBIOS_DESACTIVADOS'; end if;
    update public.bookings set status = 'cancelado', note = trim(note || ' · Cancelado por la clienta') where id = b.id;
  else
    if coalesce((s->>'mv')::boolean, true) = false then raise exception 'CAMBIOS_DESACTIVADOS'; end if;
    mx := coalesce(nullif(s->>'mx', '')::int, 1);
    if mx > 0 and b.moves >= mx then raise exception 'MAXIMO_CAMBIOS'; end if;
    dur := b.ends_at - b.starts_at;
    if not public.bk_slot_staff(biz.id, p_start, p_start + dur, b.staff_id) then raise exception 'TURNO_NO_DISPONIBLE'; end if;
    begin
      update public.bookings set starts_at = p_start, ends_at = p_start + dur, moves = moves + 1,
             note = trim(note || ' · Cambiado por la clienta') where id = b.id;
    exception when exclusion_violation then raise exception 'TURNO_OCUPADO';
    end;
  end if;

  select * into c from public.push_cfg where id = 1;
  if found then
    perform net.http_post(url := c.url,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
      body := jsonb_build_object('kind', 'cambio', 'booking', b.id, 'action', case when p_start is null then 'cancel' else 'move' end));
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- order_view: nombre del profesional, servicio y reglas de cambios para «Tu turno».
do $do$
declare src text;
begin
  select pg_get_functiondef('public.order_view(text)'::regprocedure) into src;
  if position('''self''' in src) = 0 then
    src := replace(src, '''moves'', k.moves)', '''moves'', k.moves, ''item'', k.item_id, ''pro'', (select st.name from public.staff st where st.id = k.staff_id))');
    src := replace(src, '''gcal'', public.feat_on(b, ''gcal'')),', '''gcal'', public.feat_on(b, ''gcal''), ''self'', public.bk_self(b)),');
    execute src;
  end if;
end $do$;
