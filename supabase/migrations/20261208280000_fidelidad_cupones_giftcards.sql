-- Tarjeta de fidelidad, cupones y gift cards (cada uno con su interruptor por tienda).
-- No se toca place_order: el código se aplica DESPUÉS de crear la reserva (order_apply_code), una sola vez,
-- mientras el pago está pendiente. Si el código falla, la reserva sigue igual a precio normal.

alter table public.orders add column if not exists discount numeric not null default 0 check (discount >= 0);
alter table public.orders add column if not exists code text;
alter table public.orders add column if not exists code_kind text check (code_kind is null or code_kind in ('cupon', 'giftcard'));
alter table public.bookings add column if not exists credit numeric not null default 0 check (credit >= 0);
alter table public.clients add column if not exists redeemed int not null default 0 check (redeemed >= 0);

create or replace function public.feat_on(biz public.businesses, k text) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(biz.features->>k, case when biz.plan = 'pro' then 'true' else 'false' end) = 'true'
$$;

create table if not exists public.coupons (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  code        text not null check (code ~ '^[A-Z0-9]{3,20}$'),
  kind        text not null check (kind in ('pct', 'amt')),
  value       numeric not null check (value > 0),
  max_uses    int check (max_uses is null or max_uses > 0),
  uses        int not null default 0,
  until       date,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (business_id, code),
  check (kind <> 'pct' or value <= 100)
);
create table if not exists public.giftcards (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  code        text not null check (code ~ '^[A-Z0-9]{6,20}$'),
  initial     numeric not null check (initial > 0),
  balance     numeric not null check (balance >= 0),
  to_name     text not null default '' check (length(to_name) <= 80),
  from_name   text not null default '' check (length(from_name) <= 80),
  until       date,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (business_id, code)
);
alter table public.coupons enable row level security;
alter table public.giftcards enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'coupons' and policyname = 'cupones: equipo') then
    create policy "cupones: equipo" on public.coupons for all
      using ((select public.is_member(business_id))) with check ((select public.is_member(business_id)));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'giftcards' and policyname = 'gift: equipo') then
    create policy "gift: equipo" on public.giftcards for all
      using ((select public.is_member(business_id))) with check ((select public.is_member(business_id)));
  end if;
end $$;
grant select, insert, update, delete on public.coupons, public.giftcards to authenticated;

-- Calcula cuánto descuenta un código sobre un total (no cambia nada).
create or replace function public.code_check(p_slug text, p_code text, p_total numeric)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare biz public.businesses%rowtype; c public.coupons%rowtype; g public.giftcards%rowtype; k text; amt numeric;
begin
  select * into biz from public.businesses where slug = p_slug and public.biz_live(status, active_until);
  if not found then raise exception 'NEGOCIO_NO_DISPONIBLE'; end if;
  k := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if k = '' then raise exception 'CODIGO_INVALIDO'; end if;
  if public.feat_on(biz, 'cupones') then
    select * into c from public.coupons where business_id = biz.id and code = k;
    if found then
      if not c.active or (c.until is not null and c.until < (now() at time zone biz.tz)::date)
         or (c.max_uses is not null and c.uses >= c.max_uses) then raise exception 'CODIGO_VENCIDO'; end if;
      amt := least(greatest(p_total, 0), case c.kind when 'pct' then round(p_total * c.value / 100) else c.value end);
      return jsonb_build_object('kind', 'cupon', 'code', k, 'amount', amt,
        'label', case c.kind when 'pct' then c.value || '% de descuento' else 'Descuento' end);
    end if;
  end if;
  if public.feat_on(biz, 'giftcards') then
    select * into g from public.giftcards where business_id = biz.id and code = k;
    if found then
      if not g.active or g.balance <= 0 or (g.until is not null and g.until < (now() at time zone biz.tz)::date) then
        raise exception 'CODIGO_VENCIDO';
      end if;
      return jsonb_build_object('kind', 'giftcard', 'code', k, 'amount', least(greatest(p_total, 0), g.balance),
                                'label', 'Gift card', 'balance', g.balance);
    end if;
  end if;
  raise exception 'CODIGO_INVALIDO';
end $$;

-- Aplica el código a una reserva recién hecha (una vez, con el pago pendiente).
create or replace function public.order_apply_code(p_token text, p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.orders%rowtype; biz public.businesses%rowtype; r jsonb; d numeric; off_due numeric; k text;
begin
  select * into o from public.orders where access_token = p_token and length(p_token) >= 32 for update;
  if not found then raise exception 'RESERVA_NO_ENCONTRADA'; end if;
  if o.code is not null then raise exception 'YA_TIENE_CODIGO'; end if;
  if o.pay_status <> 'pendiente' or o.status <> 'nuevo' then raise exception 'RESERVA_NO_MODIFICABLE'; end if;
  select * into biz from public.businesses where id = o.business_id;
  r := public.code_check(biz.slug, p_code, o.total);
  k := r->>'code';
  if r->>'kind' = 'cupon' then
    update public.coupons set uses = uses + 1
     where business_id = biz.id and code = k and active and (max_uses is null or uses < max_uses);
    if not found then raise exception 'CODIGO_VENCIDO'; end if;
    d := (r->>'amount')::numeric;
  else
    -- Gift card: se descuenta del saldo con la fila bloqueada (dos compras a la vez no gastan dos veces).
    perform 1 from public.giftcards where business_id = biz.id and code = k for update;
    select least(o.total, balance) into d from public.giftcards where business_id = biz.id and code = k;
    update public.giftcards set balance = balance - d where business_id = biz.id and code = k and balance >= d;
    if not found or d <= 0 then raise exception 'CODIGO_VENCIDO'; end if;
  end if;
  if d <= 0 then raise exception 'CODIGO_INVALIDO'; end if;
  off_due := least(d, o.due);
  -- Reparte el crédito entre los turnos según su precio; la seña de cada uno baja en proporción.
  update public.bookings b
     set credit = round(d * b.price / nullif(o.total, 0), 2),
         due = greatest(0, b.due - round(off_due * b.due / nullif(o.due, 0), 2))
   where b.order_id = o.id;
  update public.orders set discount = d, code = k, code_kind = r->>'kind', due = greatest(0, due - off_due) where id = o.id;
  -- Si ya no queda nada por pagar, se confirma solo.
  if o.due - off_due <= 0 then
    begin
      update public.bookings set status = 'reservado', confirmed_at = now() where order_id = o.id and status = 'pendiente';
    exception when exclusion_violation then raise exception 'TURNO_OCUPADO';
    end;
    update public.orders set pay_status = 'pagado', status = 'confirmado' where id = o.id;
  end if;
  return jsonb_build_object('ok', true, 'discount', d, 'due', greatest(0, o.due - off_due), 'kind', r->>'kind');
end $$;

-- Sellos de fidelidad de quien hizo la reserva.
create or replace function public.loyalty_view(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare o public.orders%rowtype; biz public.businesses%rowtype; ph text; v int; red int; every int;
begin
  select * into o from public.orders where access_token = p_token and length(p_token) >= 32;
  if not found then return null; end if;
  select * into biz from public.businesses where id = o.business_id;
  if not public.feat_on(biz, 'fidelidad') then return null; end if;
  every := greatest(2, least(50, coalesce(nullif(biz.booking->'loyalty'->>'every', '')::int, 10)));
  ph := public.phone_key(o.customer->>'te');
  if ph is null then return null; end if;
  select count(*) into v from public.bookings
   where business_id = biz.id and status = 'completado' and not noshow and public.phone_key(customer->>'te') = ph;
  select coalesce(max(redeemed), 0) into red from public.clients where business_id = biz.id and phone = ph;
  return jsonb_build_object('every', every, 'stamps', greatest(0, v - red * every),
                            'reward', coalesce(nullif(biz.booking->'loyalty'->>'reward', ''), 'un servicio de regalo'));
end $$;

-- order_view suma descuento y código.
create or replace function public.order_view(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'no', o.no, 'items', o.items, 'total', o.total, 'due', o.due, 'pay', o.pay,
    'pay_status', o.pay_status, 'status', o.status, 'created_at', o.created_at,
    'discount', o.discount, 'code', o.code, 'code_kind', o.code_kind,
    'business', jsonb_build_object('slug', b.slug, 'name', b.name, 'payments', b.payments, 'contact', b.contact,
                                   'brand', b.brand, 'currency', b.currency, 'tz', b.tz, 'booking', b.booking,
                                   'hold', coalesce(nullif(b.booking->>'hold', '')::numeric, 24),
                                   'change_hours', coalesce(nullif(b.booking->>'change_hours', '')::numeric, 24),
                                   'reagendar', coalesce(b.features->>'reagendar', 'true') = 'true',
                                   'codes', public.feat_on(b, 'cupones') or public.feat_on(b, 'giftcards')),
    'bookings', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'service', k.service, 's', k.starts_at, 'e', k.ends_at,
                                                              'status', k.status, 'staff', k.staff_id, 'moves', k.moves) order by k.starts_at)
                          from public.bookings k where k.order_id = o.id), '[]'::jsonb))
  from public.orders o join public.businesses b on b.id = o.business_id
  where o.access_token = p_token and length(p_token) >= 32;
$$;

-- Canjear el premio de fidelidad (desde la ficha de la clienta).
create or replace function public.loyalty_redeem(p_business uuid, p_phone text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  insert into public.clients (business_id, phone, redeemed) values (p_business, p_phone, 1)
  on conflict (business_id, phone) do update set redeemed = public.clients.redeemed + 1, updated_at = now();
  return true;
end $$;

revoke all on function public.code_check(text, text, numeric), public.order_apply_code(text, text),
  public.loyalty_view(text), public.loyalty_redeem(uuid, text) from public;
grant execute on function public.code_check(text, text, numeric), public.order_apply_code(text, text),
  public.loyalty_view(text) to anon, authenticated;
grant execute on function public.loyalty_redeem(uuid, text) to authenticated;
