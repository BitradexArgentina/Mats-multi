-- Gift cards igual que Luciana Moyano Studio: se compran online (monto o servicio, digital o impresa, con dedicatoria),
-- quedan pendientes hasta que el local confirma el pago, se mandan por link, se consultan con el código,
-- se usan al reservar (o en el local) y si el turno se cancela el saldo vuelve solo.
alter table public.giftcards
  add column if not exists kind text not null default 'monto',
  add column if not exists item_id uuid references public.items (id) on delete set null,
  add column if not exists svc text not null default '',
  add column if not exists msg text not null default '',
  add column if not exists tel text not null default '',
  add column if not exists fmt text not null default 'digital',
  add column if not exists pay text not null default 'studio',
  add column if not exists status text not null default 'activa',
  add column if not exists charge numeric,
  add column if not exists uses jsonb not null default '[]'::jsonb,
  add column if not exists active_at timestamptz,
  add column if not exists expires_at timestamptz,
  add column if not exists wa_at timestamptz;
update public.giftcards set status = case when active then 'activa' else 'anulada' end, active_at = coalesce(active_at, created_at),
       expires_at = coalesce(expires_at, (until + 1)::timestamptz) where active_at is null;
create index if not exists giftcards_biz_created on public.giftcards (business_id, created_at desc);

-- «active» y «until» (que usa el cobro con código) siguen al estado nuevo.
create or replace function public.gc_sync() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status not in ('pendiente', 'activa', 'anulada') or new.kind not in ('monto', 'servicio') or new.fmt not in ('digital', 'fisica') then
    raise exception 'DATOS_INVALIDOS';
  end if;
  new.active := new.status = 'activa';
  new.until := case when new.expires_at is null then null else (new.expires_at - interval '1 second')::date end;
  return new;
end $$;
create or replace trigger giftcards_sync before insert or update on public.giftcards for each row execute function public.gc_sync();

-- Configuración por tienda (booking.gc), con los mismos valores de Luciana por defecto.
create or replace function public.gc_cfg(biz public.businesses) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('montos', jsonb_build_array(15000, 25000, 40000), 'svc', true, 'libre', true, 'min', 10000, 'dias', 180,
                            'fis', true, 'fisCost', 2000, 'fistxt', 'La retirás en el local en un sobre de regalo.')
         || coalesce(biz.booking->'gc', '{}'::jsonb)
$$;

-- Código tipo «LM-7K2P-Q9XD»: 2 letras de la tienda + 8 caracteres (se guarda sin guiones).
create or replace function public.gc_code(biz public.businesses) returns text language plpgsql set search_path = '' as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; p text; c text; i int; w text[];
begin
  w := regexp_split_to_array(upper(regexp_replace(translate(biz.name, 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun'), '[^A-Za-z ]', '', 'g')), '\s+');
  w := array_remove(w, '');
  p := case when array_length(w, 1) >= 2 then left(w[1], 1) || left(w[2], 1) when array_length(w, 1) = 1 then left(w[1] || 'X', 2) else 'GC' end;
  loop
    c := p;
    for i in 1..8 loop c := c || substr(a, 1 + floor(random() * 32)::int, 1); end loop;
    exit when not exists (select 1 from public.giftcards where business_id = biz.id and code = c);
  end loop;
  return c;
end $$;

create or replace function public.gc_new_(biz public.businesses, p_kind text, p_item uuid, p_amount numeric, p_de text, p_para text, p_msg text,
                                          p_tel text, p_fmt text, p_pay text, p_active boolean, p_days int, p_charge numeric)
returns public.giftcards language plpgsql security definer set search_path = '' as $$
declare pr public.items%rowtype; amt numeric := round(coalesce(p_amount, 0)); g public.giftcards%rowtype;
begin
  if p_kind not in ('monto', 'servicio') or p_fmt not in ('digital', 'fisica') then raise exception 'DATOS_INVALIDOS'; end if;
  if length(trim(coalesce(p_de, ''))) < 1 or length(trim(coalesce(p_para, ''))) < 1 then raise exception 'DATOS_INVALIDOS'; end if;
  if p_kind = 'servicio' then
    select * into pr from public.items where id = p_item and business_id = biz.id and active;
    if not found or pr.price <= 0 then raise exception 'MONTO'; end if;
    amt := pr.price;
  end if;
  if amt <= 0 or amt > 5000000 then raise exception 'MONTO'; end if;
  insert into public.giftcards (business_id, code, kind, item_id, svc, initial, balance, from_name, to_name, msg, tel, fmt, pay, status,
                                charge, active_at, expires_at)
  values (biz.id, public.gc_code(biz), p_kind, pr.id, coalesce(pr.name, ''), amt, amt, left(trim(p_de), 40), left(trim(p_para), 40),
          left(coalesce(p_msg, ''), 160), left(coalesce(p_tel, ''), 30), p_fmt, p_pay, case when p_active then 'activa' else 'pendiente' end,
          greatest(amt, round(coalesce(p_charge, amt))), case when p_active then now() end,
          case when p_active and coalesce(p_days, 0) > 0 then now() + make_interval(days => p_days) end)
  returning * into g;
  return g;
end $$;
revoke all on function public.gc_new_(public.businesses, text, uuid, numeric, text, text, text, text, text, text, boolean, int, numeric) from public, anon, authenticated;

-- Compra online (la clienta, sin cuenta). Queda pendiente hasta que el local confirma el pago.
create or replace function public.gc_buy(p_slug text, p_kind text, p_item uuid, p_amount numeric, p_de text, p_para text, p_msg text,
                                         p_tel text, p_fmt text, p_pay text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare biz public.businesses%rowtype; cf jsonb; g public.giftcards%rowtype; fis numeric := 0; v_tel text := regexp_replace(coalesce(p_tel, ''), '\D', '', 'g');
begin
  select * into biz from public.businesses where slug = p_slug and public.biz_live(status, active_until);
  if not found or not public.feat_on(biz, 'giftcards') then raise exception 'DESACTIVADAS'; end if;
  cf := public.gc_cfg(biz);
  if p_pay not in ('transfer', 'mp') or (p_pay = 'mp' and coalesce(biz.payments->>'mp', 'false') <> 'true') then raise exception 'DATOS_INVALIDOS'; end if;
  if length(v_tel) not between 8 and 15 then raise exception 'DATOS_INVALIDOS'; end if;
  if p_fmt = 'fisica' and coalesce((cf->>'fis')::boolean, true) = false then raise exception 'DATOS_INVALIDOS'; end if;
  if p_kind = 'servicio' and coalesce((cf->>'svc')::boolean, true) = false then raise exception 'DATOS_INVALIDOS'; end if;
  if p_kind = 'monto' and not (round(p_amount) in (select x::numeric from jsonb_array_elements_text(coalesce(cf->'montos', '[]'::jsonb)) x)
     or (coalesce((cf->>'libre')::boolean, true) and round(p_amount) >= coalesce(nullif(cf->>'min', '')::numeric, 10000))) then
    raise exception 'MONTO';
  end if;
  -- Freno anti abuso: 3 pendientes por teléfono por día y 30 por hora por tienda.
  if (select count(*) from public.giftcards where business_id = biz.id and status = 'pendiente' and giftcards.tel = v_tel
        and created_at > now() - interval '1 day') >= 3
     or (select count(*) from public.giftcards where business_id = biz.id and status = 'pendiente' and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'DEMASIADAS';
  end if;
  if p_fmt = 'fisica' then fis := greatest(0, round(coalesce(nullif(cf->>'fisCost', '')::numeric, 0))); end if;
  g := public.gc_new_(biz, p_kind, p_item, p_amount, p_de, p_para, p_msg, v_tel, p_fmt, p_pay, false, 0, null);
  update public.giftcards set charge = g.initial + fis where id = g.id returning * into g;
  return jsonb_build_object('id', g.id, 'code', g.code, 'amount', g.initial, 'charge', g.charge, 'svc', g.svc);
end $$;

-- Ver una gift card con su código (link de regalo y «Consultar saldo»).
create or replace function public.gc_view(p_slug text, p_code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', g.code, 'kind', g.kind, 'svc', g.svc, 'item', g.item_id, 'amount', g.initial, 'balance', g.balance,
    'de', g.from_name, 'para', g.to_name, 'msg', g.msg, 'fmt', g.fmt, 'expires_at', g.expires_at, 'charge', g.charge,
    'status', case when g.status = 'activa' and g.expires_at is not null and g.expires_at < now() then 'vencida'
                   when g.status = 'activa' and g.balance <= 0 then 'usada' else g.status end,
    'uses', case when g.status = 'pendiente' then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('a', (u->>'a')::numeric, 'at', u->'at',
        'note', coalesce(u->>'note', ''), 'no', u->'no',
        'who', coalesce(nullif(u->>'who', ''), case when u ? 'no' then 'Reserva online' when (u->>'a')::numeric < 0 then 'Devolución automática' else 'El local' end))
        order by u->>'at') from jsonb_array_elements(g.uses) u), '[]'::jsonb) end)
  from public.giftcards g join public.businesses b on b.id = g.business_id
  where b.slug = p_slug and g.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
$$;

-- La clienta tocó «Enviar comprobante por WhatsApp».
create or replace function public.gc_wa(p_slug text, p_code text) returns boolean language sql security definer set search_path = '' as $$
  update public.giftcards g set wa_at = now() from public.businesses b
   where b.id = g.business_id and b.slug = p_slug and g.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
     and g.wa_at is null and g.status = 'pendiente' and g.created_at > now() - interval '2 days'
  returning true
$$;

-- Panel: crear (venta en el local, activa al instante), activar/anular, descontar y cambiar vencimiento.
create or replace function public.gc_admin_new(p_business uuid, p_kind text, p_item uuid, p_amount numeric, p_de text, p_para text, p_msg text,
                                               p_tel text, p_fmt text, p_days int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare biz public.businesses%rowtype; g public.giftcards%rowtype;
begin
  if not public.is_member(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  select * into biz from public.businesses where id = p_business;
  g := public.gc_new_(biz, p_kind, p_item, p_amount, p_de, p_para, p_msg, p_tel, p_fmt, 'studio', true, greatest(0, coalesce(p_days, 0)), null);
  return jsonb_build_object('id', g.id, 'code', g.code, 'amount', g.initial, 'expires_at', g.expires_at, 'svc', g.svc);
end $$;

create or replace function public.gc_set(p_id uuid, p_status text) returns boolean language plpgsql security definer set search_path = '' as $$
declare g public.giftcards%rowtype; biz public.businesses%rowtype; dias int;
begin
  select * into g from public.giftcards where id = p_id for update;
  if not found or not public.is_member(g.business_id) then raise exception 'NO_AUTORIZADO'; end if;
  if p_status not in ('activa', 'anulada') then raise exception 'ESTADO_INVALIDO'; end if;
  select * into biz from public.businesses where id = g.business_id;
  dias := coalesce(nullif(public.gc_cfg(biz)->>'dias', '')::int, 180);
  update public.giftcards set status = p_status,
         active_at = case when p_status = 'activa' then coalesce(active_at, now()) else active_at end,
         expires_at = case when p_status = 'activa' and active_at is null and dias > 0 then now() + make_interval(days => dias) else expires_at end
   where id = p_id;
  return true;
end $$;

create or replace function public.gc_use(p_business uuid, p_code text, p_amount numeric, p_note text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare g public.giftcards%rowtype; n numeric := round(coalesce(p_amount, 0));
begin
  if not public.is_member(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  select * into g from public.giftcards where business_id = p_business and code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) for update;
  if not found then raise exception 'NO_EXISTE'; end if;
  if g.status <> 'activa' then raise exception 'NO_ACTIVA'; end if;
  if g.expires_at is not null and g.expires_at < now() then raise exception 'VENCIDA'; end if;
  if n <= 0 or n > g.balance then raise exception 'SALDO_INSUFICIENTE'; end if;
  update public.giftcards set balance = balance - n,
         uses = uses || jsonb_build_array(jsonb_build_object('a', n, 'note', left(coalesce(p_note, ''), 80), 'at', now(), 'who', 'El local'))
   where id = g.id returning * into g;
  return jsonb_build_object('balance', g.balance);
end $$;

create or replace function public.gc_expiry(p_id uuid, p_until date) returns boolean language plpgsql security definer set search_path = '' as $$
declare g public.giftcards%rowtype; biz public.businesses%rowtype;
begin
  select * into g from public.giftcards where id = p_id for update;
  if not found or not public.is_member(g.business_id) then raise exception 'NO_AUTORIZADO'; end if;
  select * into biz from public.businesses where id = g.business_id;
  update public.giftcards set expires_at = case when p_until is null then null else ((p_until + 1)::timestamp at time zone biz.tz) end where id = p_id;
  return true;
end $$;

-- Pago aprobado por Mercado Pago (lo llama la función mats-mp con la clave del local).
create or replace function public.gc_mp_paid(p_id uuid, p_payment text, p_amount numeric) returns text
language plpgsql security definer set search_path = '' as $$
declare g public.giftcards%rowtype; biz public.businesses%rowtype; dias int;
begin
  select * into g from public.giftcards where id = p_id for update;
  if not found then return 'sin_gift'; end if;
  if g.status <> 'pendiente' then return 'ya_activa'; end if;
  if p_amount + 0.5 < coalesce(g.charge, g.initial) then return 'monto_menor'; end if;
  select * into biz from public.businesses where id = g.business_id;
  dias := coalesce(nullif(public.gc_cfg(biz)->>'dias', '')::int, 180);
  update public.giftcards set status = 'activa', active_at = now(), pay = 'mp',
         expires_at = case when dias > 0 then now() + make_interval(days => dias) end,
         uses = uses || jsonb_build_array(jsonb_build_object('a', 0, 'note', 'Pagada por Mercado Pago ' || p_payment, 'at', now(), 'who', 'Mercado Pago'))
   where id = p_id;
  return 'ok';
end $$;

-- Si un turno pagado (en parte) con gift card se cancela o vence, el saldo vuelve a la gift card.
create or replace function public.gc_refund_t() returns trigger language plpgsql security definer set search_path = '' as $$
declare o public.orders%rowtype;
begin
  if coalesce(old.credit, 0) > 0 and old.status in ('pendiente', 'reservado') and new.status in ('cancelado', 'vencido') and old.order_id is not null then
    select * into o from public.orders where id = old.order_id;
    if o.code_kind = 'giftcard' and o.code is not null then
      update public.giftcards set balance = balance + old.credit,
             uses = uses || jsonb_build_array(jsonb_build_object('a', -old.credit, 'note', 'Devuelto por turno cancelado', 'at', now(), 'no', o.no))
       where business_id = o.business_id and code = o.code;
      new.credit := 0;
    end if;
  end if;
  return new;
end $$;
create or replace trigger bookings_gc_refund before update of status on public.bookings for each row execute function public.gc_refund_t();

-- El cobro con código deja anotado el movimiento (reserva online).
do $do$
declare src text;
begin
  select pg_get_functiondef('public.order_apply_code(text,text)'::regprocedure) into src;
  if position('Reserva online' in src) = 0 then
    src := replace(src, 'update public.giftcards set balance = balance - d where',
      'update public.giftcards set balance = balance - d, uses = uses || jsonb_build_array(jsonb_build_object(''a'', d, ''no'', o.no, ''at'', now(), ''who'', ''Reserva online'')) where');
    execute src;
  end if;
end $do$;

revoke all on function public.gc_buy(text, text, uuid, numeric, text, text, text, text, text, text), public.gc_view(text, text), public.gc_wa(text, text),
  public.gc_admin_new(uuid, text, uuid, numeric, text, text, text, text, text, int), public.gc_set(uuid, text), public.gc_use(uuid, text, numeric, text),
  public.gc_expiry(uuid, date), public.gc_mp_paid(uuid, text, numeric) from public;
grant execute on function public.gc_buy(text, text, uuid, numeric, text, text, text, text, text, text), public.gc_view(text, text), public.gc_wa(text, text) to anon, authenticated;
grant execute on function public.gc_admin_new(uuid, text, uuid, numeric, text, text, text, text, text, int), public.gc_set(uuid, text),
  public.gc_use(uuid, text, numeric, text), public.gc_expiry(uuid, date) to authenticated;
revoke all on function public.gc_mp_paid(uuid, text, numeric), public.gc_sync(), public.gc_refund_t() from anon, authenticated;
revoke all on function public.gc_admin_new(uuid, text, uuid, numeric, text, text, text, text, text, int), public.gc_set(uuid, text),
  public.gc_use(uuid, text, numeric, text), public.gc_expiry(uuid, date) from anon;
grant execute on function public.gc_mp_paid(uuid, text, numeric) to service_role;
