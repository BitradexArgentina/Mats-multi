-- Mats multi: pegar TODO este archivo en el SQL Editor de Supabase y tocar Run.
-- Crea las tablas y el negocio demo. Se puede correr una sola vez en un proyecto vacío.

-- =====================================================================
-- Mats multi: esquema multi-negocio
-- Cada negocio (business) tiene su identificador (slug) y todos sus datos
-- llevan business_id. RLS garantiza que un negocio no vea datos de otro.
-- Basado en el sistema de Luciana Moyano Studio (repo Estestica), llevado
-- de "una base por tienda" a "una base para todas las tiendas".
-- SUPUESTOS marcados con "SUPUESTO:".
-- =====================================================================

create extension if not exists btree_gist;
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Negocios
-- ---------------------------------------------------------------------
create table public.businesses (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique
              check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'
                     and slug not in ('admin', 'api', 'auth', 'login', 'plataforma', 'pedido', 'precios', 'ayuda')),
  name        text not null check (char_length(name) between 1 and 80),
  status      text not null default 'active' check (status in ('active', 'suspended')),
  -- SUPUESTO: plan gratis con límites y planes pagos más adelante.
  plan        text not null default 'free' check (plan in ('free', 'pro')),
  tz          text not null default 'America/Argentina/Buenos_Aires',
  currency    text not null default 'ARS',
  -- Marca: {logo, cover, primary, accent, theme: 'dark'|'light', welcome}
  brand       jsonb not null default '{}'::jsonb,
  -- Contacto: {whatsapp, address, maps, instagram, tiktok, ...}
  contact     jsonb not null default '{}'::jsonb,
  -- Cobro que ve el cliente en el checkout:
  -- {titular, banco, alias, cbu, cvu, instrucciones, mplink, transfer: bool, mp: bool}
  payments    jsonb not null default '{"transfer": true, "mp": false}'::jsonb,
  -- Turnero (mismo formato que Luciana):
  -- {step, dep, hold, lead, ahead, days: {"0".."6": {on, from, to}}, off: ["AAAA-MM-DD"]}
  booking     jsonb not null default '{
    "step": 30, "dep": 30, "hold": 24, "lead": 2, "ahead": 30,
    "days": {"1": {"on": true, "from": "09:00", "to": "18:00"},
             "2": {"on": true, "from": "09:00", "to": "18:00"},
             "3": {"on": true, "from": "09:00", "to": "18:00"},
             "4": {"on": true, "from": "09:00", "to": "18:00"},
             "5": {"on": true, "from": "09:00", "to": "18:00"}},
    "off": []
  }'::jsonb,
  order_seq   int not null default 0,
  created_at  timestamptz not null default now()
);

-- Datos que el cliente final nunca debe ver (p. ej. access token de Mercado Pago).
create table public.business_secrets (
  business_id  uuid primary key references public.businesses (id) on delete cascade,
  mp_access_token text,
  updated_at   timestamptz not null default now()
);

-- Propietario de la plataforma (Mats). Invisible para los negocios.
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- Quién administra cada negocio.
create table public.business_members (
  business_id  uuid not null references public.businesses (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  role         text not null check (role in ('owner', 'guest', 'pro')),
  -- Permisos del invitado: {"pagos": false, "agenda": true, ...}
  perms        jsonb not null default '{}'::jsonb,
  display_name text,
  created_at   timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index on public.business_members (user_id);

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

create or replace function public.is_member(p_business uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_platform_admin() or exists (
    select 1 from public.business_members
    where business_id = p_business and user_id = auth.uid());
$$;

create or replace function public.is_owner(p_business uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_platform_admin() or exists (
    select 1 from public.business_members
    where business_id = p_business and user_id = auth.uid() and role = 'owner');
$$;

-- ---------------------------------------------------------------------
-- Catálogo: servicios (con turno) y productos
-- ---------------------------------------------------------------------
create table public.items (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses (id) on delete cascade,
  kind          text not null default 'service' check (kind in ('service', 'product')),
  name          text not null check (char_length(name) between 1 and 120),
  category      text not null default 'General',
  short         text not null default '',
  descr         text not null default '',
  -- [{url, type: 'image'|'video'}], máx. 8
  media         jsonb not null default '[]'::jsonb
                check (jsonb_typeof(media) = 'array' and jsonb_array_length(media) <= 8),
  price         numeric(12, 2) not null check (price >= 0),
  old_price     numeric(12, 2) not null default 0,
  duration_min  int check (duration_min is null or duration_min between 5 and 600),
  -- % de seña propio del servicio; null = usa el del negocio.
  deposit_pct   numeric(5, 2) check (deposit_pct is null or deposit_pct between 0 and 100),
  stock         int,
  active        boolean not null default true,
  sort          int not null default 0,
  created_at    timestamptz not null default now(),
  check (kind = 'product' or duration_min is not null)
);
create index on public.items (business_id, active, sort);

create table public.staff (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id) on delete cascade,
  user_id      uuid references auth.users (id) on delete set null,
  name         text not null check (char_length(name) between 1 and 80),
  photo        text,
  active       boolean not null default true,
  sort         int not null default 0,
  created_at   timestamptz not null default now()
);
create index on public.staff (business_id);

create table public.staff_items (
  staff_id  uuid not null references public.staff (id) on delete cascade,
  item_id   uuid not null references public.items (id) on delete cascade,
  primary key (staff_id, item_id)
);

-- ---------------------------------------------------------------------
-- Pedidos y turnos
-- El cliente final no tiene cuenta: compra con nombre y teléfono, igual
-- que en Luciana. Pedidos y turnos se crean SOLO con place_order().
-- ---------------------------------------------------------------------
create table public.orders (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id) on delete cascade,
  no           int not null,
  -- {n, a, te, em, nota}
  customer     jsonb not null,
  -- copia de lo comprado al momento de la compra
  items        jsonb not null check (jsonb_typeof(items) = 'array'),
  total        numeric(12, 2) not null check (total >= 0),   -- precio completo
  due          numeric(12, 2) not null check (due >= 0),     -- lo que hay que pagar ahora (seña o total)
  pay          text not null check (pay in ('transfer', 'mp', 'vip')),
  pay_mode     text not null check (pay_mode in ('sena', 'total', 'vip')),
  pay_status   text not null default 'pendiente' check (pay_status in ('pendiente', 'pagado', 'no_pago')),
  status       text not null default 'nuevo' check (status in ('nuevo', 'confirmado', 'completado', 'cancelado')),
  receipt_path text,           -- comprobante de transferencia en Storage
  -- token para que el cliente vea / cancele / mueva su pedido sin cuenta
  access_token text not null default encode(gen_random_bytes(16), 'hex'),
  mp_payment_id text,
  created_at   timestamptz not null default now(),
  unique (business_id, no)
);
create index on public.orders (business_id, created_at desc);

create table public.bookings (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id) on delete cascade,
  order_id     uuid references public.orders (id) on delete cascade,
  item_id      uuid references public.items (id) on delete set null,
  staff_id     uuid references public.staff (id) on delete set null,
  service      text not null default '',
  starts_at    timestamptz not null,
  ends_at      timestamptz not null check (ends_at > starts_at),
  status       text not null default 'pendiente'
               check (status in ('pendiente', 'reservado', 'completado', 'cancelado', 'vencido', 'bloqueado')),
  pay_mode     text not null default 'sena' check (pay_mode in ('sena', 'total', 'vip', 'bloqueo')),
  price        numeric(12, 2) not null default 0,
  due          numeric(12, 2) not null default 0,
  customer     jsonb not null default '{}'::jsonb,
  note         text not null default '',
  created_at   timestamptz not null default now(),
  confirmed_at timestamptz,
  -- Nadie ocupa un horario superpuesto del mismo profesional en el mismo negocio.
  -- Sin profesional (staff_id null) el negocio funciona como una sola agenda.
  constraint bookings_no_overlap exclude using gist (
    business_id with =,
    (coalesce(staff_id, '00000000-0000-0000-0000-000000000000'::uuid)) with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pendiente', 'reservado', 'bloqueado'))
);
create index on public.bookings (business_id, starts_at);
create index on public.bookings (order_id);

-- Post compra: reseñas (se crean por RPC con el token del pedido; fase 4).
create table public.reviews (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id) on delete cascade,
  booking_id   uuid not null unique references public.bookings (id) on delete cascade,
  name         text not null default '',
  rating       smallint not null check (rating between 1 and 5),
  comment      text check (char_length(comment) <= 1000),
  visible      boolean not null default true,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.businesses       enable row level security;
alter table public.business_secrets enable row level security;
alter table public.platform_admins  enable row level security;
alter table public.business_members enable row level security;
alter table public.items            enable row level security;
alter table public.staff            enable row level security;
alter table public.staff_items      enable row level security;
alter table public.orders           enable row level security;
alter table public.bookings         enable row level security;
alter table public.reviews          enable row level security;

-- Negocios: la tienda es pública si está activa; el dueño la edita.
create policy "negocio: lectura pública" on public.businesses
  for select using (status = 'active' or (select public.is_member(id)));
create policy "negocio: dueño edita" on public.businesses
  for update using ((select public.is_owner(id))) with check ((select public.is_owner(id)));
create policy "negocio: alta por plataforma" on public.businesses
  for insert with check ((select public.is_platform_admin()));
create policy "negocio: baja por plataforma" on public.businesses
  for delete using ((select public.is_platform_admin()));

create policy "secretos: solo dueño" on public.business_secrets
  for all using ((select public.is_owner(business_id))) with check ((select public.is_owner(business_id)));

create policy "plataforma: solo plataforma" on public.platform_admins
  for select using ((select public.is_platform_admin()));

create policy "miembros: ver equipo" on public.business_members
  for select using (user_id = (select auth.uid()) or (select public.is_member(business_id)));
create policy "miembros: dueño administra" on public.business_members
  for all using ((select public.is_owner(business_id))) with check ((select public.is_owner(business_id)));

-- Catálogo
create policy "items: lectura pública" on public.items
  for select using (
    (active and exists (select 1 from public.businesses b where b.id = business_id and b.status = 'active'))
    or (select public.is_member(business_id)));
create policy "items: equipo edita" on public.items
  for all using ((select public.is_member(business_id))) with check ((select public.is_member(business_id)));

create policy "staff: lectura pública" on public.staff
  for select using (active or (select public.is_member(business_id)));
create policy "staff: dueño edita" on public.staff
  for all using ((select public.is_owner(business_id))) with check ((select public.is_owner(business_id)));

create policy "staff_items: lectura pública" on public.staff_items
  for select using (true);
create policy "staff_items: dueño edita" on public.staff_items
  for all using (exists (select 1 from public.staff s where s.id = staff_id and (select public.is_owner(s.business_id))))
  with check (exists (select 1 from public.staff s where s.id = staff_id and (select public.is_owner(s.business_id))));

-- Pedidos y turnos: solo el equipo del negocio. El cliente final usa RPCs.
create policy "pedidos: equipo lee" on public.orders
  for select using ((select public.is_member(business_id)));
create policy "pedidos: equipo actualiza" on public.orders
  for update using ((select public.is_member(business_id))) with check ((select public.is_member(business_id)));

create policy "turnos: equipo lee" on public.bookings
  for select using ((select public.is_member(business_id)));

create policy "reseñas: lectura pública" on public.reviews
  for select using (visible or (select public.is_member(business_id)));
create policy "reseñas: equipo modera" on public.reviews
  for update using ((select public.is_member(business_id))) with check ((select public.is_member(business_id)));

-- ---------------------------------------------------------------------
-- Turnero (portado de Luciana, ahora por negocio)
-- ---------------------------------------------------------------------

-- Libera turnos sin pago que pasaron las horas de espera del negocio.
create or replace function public.bk_expire(p_business uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare h numeric; n int;
begin
  select coalesce(nullif(booking->>'hold', '')::numeric, 24) into h from public.businesses where id = p_business;
  if h is null or h <= 0 then return 0; end if;
  update public.bookings set status = 'vencido'
   where business_id = p_business and status = 'pendiente'
     and created_at < now() - make_interval(mins => (h * 60)::int);
  get diagnostics n = row_count;
  update public.orders o set pay_status = 'no_pago'
   where o.business_id = p_business and o.pay_status = 'pendiente'
     and not exists (select 1 from public.bookings b where b.order_id = o.id and b.status <> 'vencido')
     and exists (select 1 from public.bookings b where b.order_id = o.id);
  return n;
end $$;

-- Horarios ocupados de un negocio (sin datos personales), para la tienda.
create or replace function public.bk_busy(p_slug text, p_from timestamptz, p_to timestamptz)
returns table (staff_id uuid, s timestamptz, e timestamptz)
language sql stable security definer set search_path = '' as $$
  select b.staff_id, b.starts_at, b.ends_at
  from public.bookings b
  join public.businesses biz on biz.id = b.business_id
  where biz.slug = p_slug and biz.status = 'active'
    and b.ends_at > p_from and b.starts_at < p_to
    and p_to - p_from <= interval '120 days'
    and (b.status in ('reservado', 'bloqueado')
      or (b.status = 'pendiente' and b.created_at >= now() - make_interval(mins =>
            (coalesce(nullif(biz.booking->>'hold', '')::numeric, 24) * 60)::int)));
$$;

-- ¿El horario respeta la agenda del negocio?
create or replace function public.bk_slot_ok(p_business uuid, p_start timestamptz, p_end timestamptz)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  biz public.businesses%rowtype; c jsonb; l timestamp; le timestamp; d jsonb;
  st int; fr time; t2 time; mins int;
begin
  select * into biz from public.businesses where id = p_business;
  if not found then return false; end if;
  c := biz.booking;
  l := p_start at time zone biz.tz; le := p_end at time zone biz.tz;
  st := greatest(5, coalesce(nullif(c->>'step', '')::int, 30));
  if p_start < now() + make_interval(mins => (coalesce(nullif(c->>'lead', '')::numeric, 2) * 60)::int) then return false; end if;
  if p_start > now() + make_interval(days => coalesce(nullif(c->>'ahead', '')::int, 30) + 1) then return false; end if;
  if le::date <> l::date then return false; end if;
  if coalesce(c->'off', '[]'::jsonb) ? to_char(l::date, 'YYYY-MM-DD') then return false; end if;
  d := c->'days'->(extract(dow from l)::int::text);
  if d is null or coalesce(d->>'on', 'false') <> 'true' then return false; end if;
  fr := (d->>'from')::time; t2 := (d->>'to')::time;
  if l::time < fr or le::time > t2 then return false; end if;
  mins := (extract(epoch from (l::time - fr)) / 60)::int;
  return mins % st = 0;
end $$;

-- Checkout: crea el pedido y sus turnos en una sola operación.
-- p_items: [{id, q?, s?: inicio del turno, staff?: uuid}]
create or replace function public.place_order(
  p_slug text, p_pay text, p_mode text, p_customer jsonb, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  biz public.businesses%rowtype; it jsonb; pr public.items%rowtype;
  s timestamptz; e timestamptz; q int; pct numeric; d numeric;
  full_t numeric := 0; due_t numeric := 0; lines jsonb := '[]'::jsonb;
  v_no int; oid uuid; v_staff uuid;
begin
  select * into biz from public.businesses where slug = p_slug and status = 'active';
  if not found then raise exception 'NEGOCIO_NO_DISPONIBLE'; end if;
  if p_mode not in ('sena', 'total') then raise exception 'ELEGI_PAGO'; end if;
  if p_pay not in ('transfer', 'mp') then raise exception 'PEDIDO_INVALIDO'; end if;
  if coalesce(biz.payments->>p_pay, 'false') <> 'true' then raise exception 'MEDIO_DE_PAGO_DESACTIVADO'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then raise exception 'PEDIDO_INVALIDO'; end if;
  if jsonb_typeof(p_customer) <> 'object' or length(p_customer::text) > 4000
     or coalesce(p_customer->>'n', '') = '' or coalesce(p_customer->>'te', '') = '' then
    raise exception 'FALTAN_DATOS';
  end if;

  perform public.bk_expire(biz.id);

  update public.businesses set order_seq = order_seq + 1 where id = biz.id returning order_seq into v_no;
  insert into public.orders (business_id, no, customer, items, total, due, pay, pay_mode)
  values (biz.id, v_no, p_customer, '[]', 0, 0, p_pay, p_mode) returning id into oid;

  for it in select * from jsonb_array_elements(p_items) loop
    select * into pr from public.items where id = (it->>'id')::uuid and business_id = biz.id and active;
    if not found then raise exception 'PRODUCTO_NO_DISPONIBLE'; end if;

    if pr.kind = 'service' then
      s := (it->>'s')::timestamptz;
      if s is null then raise exception 'ELEGI_HORARIO: %', pr.name; end if;
      e := s + make_interval(mins => pr.duration_min);
      v_staff := nullif(it->>'staff', '')::uuid;
      if v_staff is not null and not exists (
        select 1 from public.staff st join public.staff_items si on si.staff_id = st.id
        where st.id = v_staff and st.business_id = biz.id and st.active and si.item_id = pr.id) then
        raise exception 'PROFESIONAL_INVALIDO: %', pr.name;
      end if;
      if not public.bk_slot_ok(biz.id, s, e) then raise exception 'TURNO_NO_DISPONIBLE: %', pr.name; end if;
      pct := coalesce(pr.deposit_pct, nullif(biz.booking->>'dep', '')::numeric, 30);
      d := case p_mode when 'total' then pr.price else ceil(pr.price * pct / 100) end;
      begin
        insert into public.bookings (business_id, order_id, item_id, staff_id, service, starts_at, ends_at,
                                     pay_mode, price, due, customer)
        values (biz.id, oid, pr.id, v_staff, pr.name, s, e, p_mode, pr.price, d,
                jsonb_build_object('n', trim(coalesce(p_customer->>'n', '') || ' ' || coalesce(p_customer->>'a', '')),
                                   'te', p_customer->>'te', 'em', p_customer->>'em'));
      exception when exclusion_violation then raise exception 'TURNO_OCUPADO: %', pr.name;
      end;
      full_t := full_t + pr.price; due_t := due_t + d;
      lines := lines || jsonb_build_array(jsonb_build_object(
        'id', pr.id, 'n', pr.name, 'q', 1, 'p', pr.price, 'd', d, 's', s, 'e', e, 'staff', v_staff));
    else
      q := greatest(1, least(50, coalesce(nullif(it->>'q', '')::int, 1)));
      if pr.stock is not null then
        update public.items set stock = stock - q where id = pr.id and stock >= q;
        if not found then raise exception 'SIN_STOCK: %', pr.name; end if;
      end if;
      -- SUPUESTO: los productos se pagan completos aunque el turno vaya con seña.
      full_t := full_t + pr.price * q; due_t := due_t + pr.price * q;
      lines := lines || jsonb_build_array(jsonb_build_object(
        'id', pr.id, 'n', pr.name, 'q', q, 'p', pr.price, 'd', pr.price * q));
    end if;
  end loop;

  update public.orders set items = lines, total = full_t, due = due_t where id = oid;

  return jsonb_build_object(
    'ok', true, 'id', oid, 'no', v_no, 'total', full_t, 'due', due_t,
    'token', (select access_token from public.orders where id = oid),
    'hold', coalesce(nullif(biz.booking->>'hold', '')::numeric, 24));
end $$;

-- Panel: cambiar el estado de un turno (confirmar pago, completar, cancelar).
create or replace function public.bk_set(p_id uuid, p_status text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype;
begin
  select * into b from public.bookings where id = p_id for update;
  if not found then return false; end if;
  if not public.is_member(b.business_id) then raise exception 'NO_AUTORIZADO'; end if;
  if p_status not in ('pendiente', 'reservado', 'completado', 'cancelado') then raise exception 'ESTADO_INVALIDO'; end if;
  begin
    update public.bookings
       set status = p_status,
           confirmed_at = case when p_status = 'reservado' then now() else confirmed_at end
     where id = p_id;
  exception when exclusion_violation then raise exception 'TURNO_OCUPADO';
  end;
  if b.order_id is not null then
    if p_status in ('reservado', 'completado') and not exists (
         select 1 from public.bookings where order_id = b.order_id and status in ('pendiente', 'vencido')) then
      update public.orders set pay_status = 'pagado', status = 'confirmado'
       where id = b.order_id and pay_status <> 'pagado';
    elsif p_status = 'cancelado' and not exists (
         select 1 from public.bookings where order_id = b.order_id and status not in ('cancelado', 'vencido')) then
      update public.orders set pay_status = 'no_pago', status = 'cancelado'
       where id = b.order_id and pay_status = 'pendiente';
    end if;
  end if;
  return true;
end $$;

-- Panel: aprobar el pago de un pedido (transferencia recibida) => confirma sus turnos.
create or replace function public.order_approve(p_order uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare o public.orders%rowtype;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then return false; end if;
  if not public.is_member(o.business_id) then raise exception 'NO_AUTORIZADO'; end if;
  begin
    update public.bookings set status = 'reservado', confirmed_at = now()
     where order_id = p_order and status in ('pendiente', 'vencido');
  exception when exclusion_violation then raise exception 'TURNO_OCUPADO';
  end;
  update public.orders set pay_status = 'pagado', status = 'confirmado' where id = p_order;
  return true;
end $$;

-- Panel: bloquear un horario (vacaciones, trámite).
create or replace function public.bk_block(p_business uuid, p_start timestamptz, p_end timestamptz,
                                           p_note text, p_staff uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare i uuid;
begin
  if not public.is_member(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  if p_end <= p_start or p_end - p_start > interval '31 days' then raise exception 'RANGO_INVALIDO'; end if;
  if p_staff is not null and not exists (select 1 from public.staff where id = p_staff and business_id = p_business) then
    raise exception 'PROFESIONAL_INVALIDO';
  end if;
  begin
    insert into public.bookings (business_id, staff_id, service, starts_at, ends_at, status, pay_mode, note)
    values (p_business, p_staff, 'Horario bloqueado', p_start, p_end, 'bloqueado', 'bloqueo', left(coalesce(p_note, ''), 200))
    returning id into i;
  exception when exclusion_violation then raise exception 'TURNO_OCUPADO';
  end;
  return i;
end $$;

-- Cliente: ver su pedido con el token (sin cuenta).
create or replace function public.order_view(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'no', o.no, 'items', o.items, 'total', o.total, 'due', o.due, 'pay', o.pay,
    'pay_status', o.pay_status, 'status', o.status, 'created_at', o.created_at,
    'business', jsonb_build_object('slug', b.slug, 'name', b.name, 'payments', b.payments, 'contact', b.contact,
                                   'brand', b.brand, 'currency', b.currency, 'tz', b.tz,
                                   'hold', coalesce(nullif(b.booking->>'hold', '')::numeric, 24)),
    'bookings', coalesce((select jsonb_agg(jsonb_build_object('service', k.service, 's', k.starts_at, 'e', k.ends_at, 'status', k.status) order by k.starts_at)
                          from public.bookings k where k.order_id = o.id), '[]'::jsonb))
  from public.orders o join public.businesses b on b.id = o.business_id
  where o.access_token = p_token and length(p_token) >= 32;
$$;

-- Permisos de ejecución
revoke all on function public.bk_expire(uuid), public.bk_slot_ok(uuid, timestamptz, timestamptz)
  from public, anon, authenticated;
revoke all on function public.place_order(text, text, text, jsonb, jsonb), public.bk_busy(text, timestamptz, timestamptz),
  public.order_view(text), public.bk_set(uuid, text), public.order_approve(uuid),
  public.bk_block(uuid, timestamptz, timestamptz, text, uuid) from public;
grant execute on function public.place_order(text, text, text, jsonb, jsonb),
  public.bk_busy(text, timestamptz, timestamptz), public.order_view(text) to anon, authenticated;
grant execute on function public.bk_set(uuid, text), public.order_approve(uuid),
  public.bk_block(uuid, timestamptz, timestamptz, text, uuid) to authenticated;

-- Negocio de demostración para probar la tienda: /demo
-- (datos inventados; no es ningún negocio real)
insert into public.businesses (slug, name, brand, contact, payments, booking)
values (
  'demo', 'Studio Demo',
  '{"primary": "#d4aa55", "accent": "#f5d0fe", "theme": "dark", "logo": "https://mats-multi.onrender.com/brand/mats-logo.png", "cover": "https://mats-multi.onrender.com/brand/mats-banner.webp", "welcome": "Cejas, pestañas y uñas. Reservá tu turno online."}',
  '{"whatsapp": "5491100000000", "address": "Av. Siempreviva 742, CABA"}',
  '{"transfer": true, "mp": true, "titular": "Studio Demo", "banco": "Banco Demo", "alias": "studio.demo.mp", "cbu": "0000003100000000000000", "mplink": "https://mpago.la/demo"}',
  '{"step": 30, "dep": 30, "hold": 24, "lead": 2, "ahead": 21,
    "days": {"1": {"on": true, "from": "10:00", "to": "19:00"},
             "2": {"on": true, "from": "10:00", "to": "19:00"},
             "3": {"on": true, "from": "10:00", "to": "19:00"},
             "4": {"on": true, "from": "10:00", "to": "19:00"},
             "5": {"on": true, "from": "10:00", "to": "19:00"},
             "6": {"on": true, "from": "10:00", "to": "14:00"}},
    "off": []}'
)
on conflict (slug) do nothing;

insert into public.items (business_id, kind, name, category, short, descr, price, old_price, duration_min, sort)
select b.id, x.kind, x.name, x.category, x.short, x.descr, x.price, x.old_price, x.duration_min, x.sort
from public.businesses b,
(values
  ('service', 'Lifting de pestañas', 'Pestañas', 'Curvatura natural por 6 semanas', 'Incluye tinte y nutrición.', 18000, 0, 60, 1),
  ('service', 'Perfilado de cejas', 'Cejas', 'Diseño según tu rostro', 'Perfilado con pinza y cera.', 9000, 11000, 30, 2),
  ('service', 'Esmaltado semipermanente', 'Uñas', 'Dura hasta 3 semanas', 'Incluye limado y cutículas.', 12000, 0, 90, 3),
  ('product', 'Sérum para pestañas', 'Productos', 'Fortalece y alarga', 'Frasco de 5 ml.', 15000, 0, null, 4)
) as x(kind, name, category, short, descr, price, old_price, duration_min, sort)
where b.slug = 'demo'
  and not exists (select 1 from public.items i where i.business_id = b.id);
-- Fotos de cada negocio (logo, portada y fotos de servicios). Público para leer;
-- solo el equipo del negocio sube o borra, y solo dentro de su carpeta <business_id>/.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.media_business(p_name text) returns uuid
language sql immutable as $$
  select case when split_part(p_name, '/', 1) ~ '^[0-9a-f-]{36}$' then split_part(p_name, '/', 1)::uuid end
$$;

drop policy if exists "media: equipo sube" on storage.objects;
create policy "media: equipo sube" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (public.is_member(public.media_business(name)) or public.is_platform_admin()));

drop policy if exists "media: equipo actualiza" on storage.objects;
create policy "media: equipo actualiza" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (public.is_member(public.media_business(name)) or public.is_platform_admin()));

drop policy if exists "media: equipo borra" on storage.objects;
create policy "media: equipo borra" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (public.is_member(public.media_business(name)) or public.is_platform_admin()));
-- Panel maestro de Mats: servicios prendidos por tienda, protección de plan/estado
-- y alta de negocio con su dueño en un solo paso (solo administradores de la plataforma).

alter table public.businesses add column if not exists features jsonb not null default '{}'::jsonb;

-- El dueño edita su tienda, pero plan, estado y servicios solo los cambia la plataforma.
create or replace function public.guard_business_platform_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Sin usuario (SQL del dueño de la base) se permite; un usuario logueado que no es de la plataforma, no.
  if auth.uid() is not null and not public.is_platform_admin() and (
       new.plan is distinct from old.plan
    or new.status is distinct from old.status
    or new.features is distinct from old.features
    or new.slug is distinct from old.slug) then
    raise exception 'SOLO_PLATAFORMA';
  end if;
  return new;
end $$;

create trigger businesses_guard_platform_fields
  before update on public.businesses
  for each row execute function public.guard_business_platform_fields();

-- Alta de negocio + dueño (crea el usuario con contraseña ya confirmado si no existe).
create or replace function public.platform_create_business(
  p_slug text, p_name text, p_email text, p_password text, p_plan text default 'free'
) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_biz uuid;
  v_uid uuid;
  v_email text := lower(trim(p_email));
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'EMAIL_INVALIDO'; end if;

  insert into public.businesses (slug, name, plan, brand)
  values (lower(trim(p_slug)), trim(p_name), coalesce(p_plan, 'free'),
          '{"primary": "#d4aa55", "theme": "dark"}'::jsonb)
  returning id into v_biz;

  select id into v_uid from auth.users where lower(email) = v_email limit 1;
  if v_uid is null then
    if coalesce(length(p_password), 0) < 8 then raise exception 'CLAVE_CORTA'; end if;
    v_uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
      extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid,
      jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true),
      'email', v_uid::text, now(), now(), now());
  end if;

  insert into public.business_members (business_id, user_id, role)
  values (v_biz, v_uid, 'owner')
  on conflict do nothing;

  return v_biz;
end $$;

revoke all on function public.platform_create_business(text, text, text, text, text) from public, anon;
grant execute on function public.platform_create_business(text, text, text, text, text) to authenticated;
-- Panel maestro: ver el email del dueño de cada tienda y cambiarle la contraseña.
create or replace function public.platform_owners()
returns table (business_id uuid, email text)
language sql stable security definer set search_path = public as $$
  select m.business_id, u.email::text
  from public.business_members m join auth.users u on u.id = m.user_id
  where m.role = 'owner' and public.is_platform_admin()
$$;

create or replace function public.platform_set_owner_password(p_business uuid, p_password text)
returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  if coalesce(length(p_password), 0) < 8 then raise exception 'CLAVE_CORTA'; end if;
  update auth.users u
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         email_confirmed_at = coalesce(u.email_confirmed_at, now()),
         updated_at = now()
   where u.id in (select m.user_id from public.business_members m where m.business_id = p_business and m.role = 'owner');
end $$;

revoke all on function public.platform_owners() from public, anon;
revoke all on function public.platform_set_owner_password(uuid, text) from public, anon;
grant execute on function public.platform_owners() to authenticated;
grant execute on function public.platform_set_owner_password(uuid, text) to authenticated;
-- Vencimiento automático, límites por tienda y turnero blindado (regla de Luciana, por negocio).

alter table public.businesses
  add column if not exists active_until timestamptz,
  add column if not exists max_items int,
  add column if not exists max_staff int not null default 1;

-- Una tienda está viva si está activa y no se le venció el plazo.
create or replace function public.biz_live(p_status text, p_until timestamptz) returns boolean
language sql stable as $$ select p_status = 'active' and (p_until is null or p_until > now()) $$;

alter policy "negocio: lectura pública" on public.businesses
  using (public.biz_live(status, active_until) or (select public.is_member(id)));
alter policy "items: lectura pública" on public.items
  using ((active and exists (select 1 from public.businesses b where b.id = business_id and public.biz_live(b.status, b.active_until)))
         or (select public.is_member(business_id)));

-- place_order y bk_busy: solo tiendas vivas.
do $$
declare s text; d text;
begin
  foreach s in array array['public.place_order(text,text,text,jsonb,jsonb)',
                           'public.bk_busy(text,timestamp with time zone,timestamp with time zone)'] loop
    d := pg_get_functiondef(s::regprocedure);
    d := replace(d, 'biz.status = ''active''', 'public.biz_live(biz.status, biz.active_until)');
    d := replace(d, 'and status = ''active''', 'and public.biz_live(status, active_until)');
    execute d;
  end loop;
end $$;

-- Límite de servicios que fija la plataforma.
create or replace function public.guard_items_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  select max_items into lim from public.businesses where id = new.business_id;
  if lim is not null then
    perform pg_advisory_xact_lock(hashtextextended('items:' || new.business_id::text, 0));
    select count(*) into n from public.items where business_id = new.business_id;
    if n >= lim then raise exception 'LIMITE_SERVICIOS: %', lim; end if;
  end if;
  return new;
end $$;
create trigger items_limit before insert on public.items
  for each row execute function public.guard_items_limit();

-- Límite de profesionales activos que fija la plataforma.
create or replace function public.guard_staff_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  if not new.active then return new; end if;
  if tg_op = 'UPDATE' and old.active then return new; end if;
  select max_staff into lim from public.businesses where id = new.business_id;
  perform pg_advisory_xact_lock(hashtextextended('staff:' || new.business_id::text, 0));
  select count(*) into n from public.staff where business_id = new.business_id and active and id <> new.id;
  if n >= coalesce(lim, 1) then raise exception 'LIMITE_PROFESIONALES: %', coalesce(lim, 1); end if;
  return new;
end $$;
create trigger staff_limit before insert or update of active on public.staff
  for each row execute function public.guard_staff_limit();

-- Turnero blindado (2ª capa, la 1ª es la restricción de exclusión por profesional):
--  * todo debe ser del mismo negocio (servicio, profesional y pedido);
--  * dos turnos activos que se pisan solo conviven si los dos tienen profesional y son distintos;
--    un turno sin profesional o un bloqueo general choca con todos los del negocio;
--  * candado por negocio para que dos reservas simultáneas no pasen a la vez;
--  * si el turnero de la tienda está apagado, no entran reservas nuevas.
create or replace function public.bk_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare hit uuid;
begin
  if new.item_id is not null and not exists (select 1 from public.items where id = new.item_id and business_id = new.business_id) then
    raise exception 'SERVICIO_DE_OTRO_NEGOCIO';
  end if;
  if new.staff_id is not null and not exists (select 1 from public.staff where id = new.staff_id and business_id = new.business_id) then
    raise exception 'PROFESIONAL_DE_OTRO_NEGOCIO';
  end if;
  if new.order_id is not null and not exists (select 1 from public.orders where id = new.order_id and business_id = new.business_id) then
    raise exception 'PEDIDO_DE_OTRO_NEGOCIO';
  end if;
  if tg_op = 'INSERT' and new.status <> 'bloqueado' and exists (
       select 1 from public.businesses where id = new.business_id and coalesce(features->>'turnero', 'true') = 'false') then
    raise exception 'TURNERO_DESACTIVADO';
  end if;
  if new.status not in ('pendiente', 'reservado', 'bloqueado') then return new; end if;
  if tg_op = 'UPDATE' and old.status = new.status and old.starts_at = new.starts_at and old.ends_at = new.ends_at
     and old.staff_id is not distinct from new.staff_id and old.business_id = new.business_id then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('bk:' || new.business_id::text, 0));
  select b.id into hit from public.bookings b
   where b.business_id = new.business_id and b.id <> new.id
     and b.status in ('pendiente', 'reservado', 'bloqueado')
     and b.starts_at < new.ends_at and b.ends_at > new.starts_at
     and (new.staff_id is null or b.staff_id is null or b.staff_id = new.staff_id)
   limit 1;
  if hit is not null then raise exception 'TURNO_OCUPADO' using errcode = '23P01'; end if;
  return new;
end $$;
create trigger bk_guard before insert or update of starts_at, ends_at, status, staff_id, business_id on public.bookings
  for each row execute function public.bk_guard();
revoke all on function public.bk_guard() from public, anon, authenticated;

-- Vencimiento automático: cada 10 minutos pausa las tiendas vencidas (no borra nada).
create extension if not exists pg_cron;
select cron.schedule('mats-vencimientos', '*/10 * * * *',
  $$update public.businesses set status = 'suspended' where status = 'active' and active_until is not null and active_until <= now()$$);

-- Solo la plataforma cambia vencimiento y límites (el dueño no puede extenderse el plan).
create or replace function public.guard_business_platform_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Sin usuario (SQL del dueño de la base) se permite; un usuario logueado que no es de la plataforma, no.
  if auth.uid() is not null and not public.is_platform_admin() and (
       new.plan is distinct from old.plan
    or new.status is distinct from old.status
    or new.features is distinct from old.features
    or new.slug is distinct from old.slug
    or new.active_until is distinct from old.active_until
    or new.max_items is distinct from old.max_items
    or new.max_staff is distinct from old.max_staff) then
    raise exception 'SOLO_PLATAFORMA';
  end if;
  return new;
end $$;

-- Profesional fijo por servicio (como Luciana: cada servicio tiene su "pro").
alter table public.items add column if not exists staff_id uuid references public.staff (id) on delete set null;

create or replace function public.guard_item_staff() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.staff_id is not null and not exists (select 1 from public.staff where id = new.staff_id and business_id = new.business_id) then
    raise exception 'PROFESIONAL_DE_OTRO_NEGOCIO';
  end if;
  return new;
end $$;
create trigger items_staff before insert or update of staff_id, business_id on public.items
  for each row execute function public.guard_item_staff();
revoke all on function public.guard_item_staff() from public, anon, authenticated;

-- place_order: el profesional sale del servicio (items.staff_id), nunca del navegador.
do $do$
declare d text;
begin
  d := pg_get_functiondef('public.place_order(text,text,text,jsonb,jsonb)'::regprocedure);
  d := replace(d, $r$      v_staff := nullif(it->>'staff', '')::uuid;
      if v_staff is not null and not exists (
        select 1 from public.staff st join public.staff_items si on si.staff_id = st.id
        where st.id = v_staff and st.business_id = biz.id and st.active and si.item_id = pr.id) then
        raise exception 'PROFESIONAL_INVALIDO: %', pr.name;
      end if;$r$, $r$      -- Profesional fijo del servicio; si está inactivo o no tiene, agenda general (choca con todos).
      v_staff := null;
      select st.id into v_staff from public.staff st
       where st.id = pr.staff_id and st.business_id = biz.id and st.active;$r$);
  if position('pr.staff_id' in d) = 0 then raise exception 'NO_SE_PUDO_PARCHEAR_PLACE_ORDER'; end if;
  execute d;
end $do$;

-- Tienda nueva con contenido de muestra de Mats: logo blanco, banner y 4 servicios de estética.
-- Respeta el máximo de servicios de la tienda y no pisa nada que ya tenga.
create or replace function public.platform_seed_business(p_business uuid)
returns void language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  update public.businesses
     set brand = jsonb_build_object('logo', '/brand/mats-logo-white.png', 'cover', '/brand/mats-banner.webp', 'primary', '#d4aa55',
                                    'welcome', 'Belleza y bienestar. Reservá tu turno online en minutos.')
                 || (select coalesce(jsonb_object_agg(e.k, e.v), '{}'::jsonb)
                       from jsonb_each(coalesce(brand, '{}'::jsonb)) e(k, v) where e.v <> '""'::jsonb)
   where id = p_business;
  if exists (select 1 from public.items where business_id = p_business) then return; end if;
  select max_items into lim from public.businesses where id = p_business;
  n := least(4, coalesce(lim, 4));
  insert into public.items (business_id, kind, name, category, short, descr, price, duration_min, sort)
  select p_business, 'service', x.name, x.cat, x.short, x.descr, x.price, x.dur, x.ord
    from (values
      (1, 'Lifting de pestañas', 'Pestañas', 'Curvatura natural que dura semanas', 'Eleva y curva tus pestañas naturales sin extensiones.
## Qué incluye
Lifting, tinte y nutrición.
## Cuidados después
No mojar ni maquillar las pestañas por 24 horas.', 18000, 60),
      (2, 'Perfilado de cejas', 'Cejas', 'Diseño según la forma de tu rostro', 'Diseño y perfilado con pinza y cera para una mirada prolija.
## Qué incluye
Visagismo, perfilado y retoque.', 12000, 45),
      (3, 'Esmaltado semipermanente', 'Uñas', 'Brillo y color que dura hasta 3 semanas', 'Manos prolijas con esmaltado de larga duración.
## Qué incluye
Limado, cutículas y esmaltado semipermanente.', 15000, 60),
      (4, 'Limpieza facial profunda', 'Piel', 'Piel limpia, luminosa y renovada', 'Limpieza con extracción, exfoliación y máscara según tu tipo de piel.
## Antes del turno
Venir sin maquillaje.', 25000, 75)
    ) as x(ord, name, cat, short, descr, price, dur)
   where x.ord <= n
   order by x.ord;
end $$;
revoke all on function public.platform_seed_business(uuid) from public, anon;
grant execute on function public.platform_seed_business(uuid) to authenticated;

-- Mantener despierto el servidor gratis de Render (Maty aprobó, 2026-12-08): ping cada 10 minutos.
create extension if not exists pg_net;
select cron.schedule('mats-despierto', '*/10 * * * *', $$select net.http_get('https://mats-multi.onrender.com/login')$$);
-- Avisos push al celular del dueño (como Luciana): entra una reserva → notificación aunque el celular esté bloqueado.
-- Las claves VAPID y el secreto se cargan aparte en push_cfg (NO van al repo).
create extension if not exists pg_net;

create table if not exists public.push_cfg (
  id int primary key default 1 check (id = 1),
  vapid_pub text not null,
  vapid_priv text not null,
  secret text not null,
  url text not null
);
create table if not exists public.push_subs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
-- Sin políticas: nadie las lee directo, solo las funciones de abajo y la función push.
alter table public.push_cfg enable row level security;
alter table public.push_subs enable row level security;

-- Clave pública para suscribir el celular (no es secreta).
create or replace function public.push_public_key() returns text
language sql stable security definer set search_path = public as $$
  select vapid_pub from public.push_cfg where id = 1;
$$;

create or replace function public.save_push_sub(p_endpoint text, p_p256dh text, p_auth text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NO_AUTORIZADO'; end if;
  if not exists (select 1 from public.business_members where user_id = auth.uid()) and not public.is_platform_admin() then
    raise exception 'NO_AUTORIZADO';
  end if;
  if coalesce(length(p_endpoint), 0) < 20 or length(p_endpoint) > 1000 or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then
    raise exception 'DATOS_INVALIDOS';
  end if;
  insert into public.push_subs (user_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  return true;
end $$;

create or replace function public.drop_push_sub(p_endpoint text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from public.push_subs where endpoint = p_endpoint and user_id = auth.uid();
  return true;
end $$;

-- Aviso de prueba al propio celular. Devuelve si este usuario tiene algún celular registrado.
create or replace function public.test_push() returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare c record;
begin
  if auth.uid() is null then raise exception 'NO_AUTORIZADO'; end if;
  select * into c from public.push_cfg where id = 1;
  if not found then return false; end if;
  perform net.http_post(url := c.url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
    body := jsonb_build_object('test', true, 'user', auth.uid()));
  return exists (select 1 from public.push_subs where user_id = auth.uid());
end $$;

-- Reserva o pedido nuevo: place_order carga los renglones al final, ahí se avisa al equipo del negocio.
create or replace function public.trg_push_order() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare c record;
begin
  if old.items = '[]'::jsonb and new.items <> '[]'::jsonb then
    select * into c from public.push_cfg where id = 1;
    if found then
      perform net.http_post(url := c.url,
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
        body := jsonb_build_object('kind', 'order', 'order', new.id));
    end if;
  end if;
  return new;
exception when others then
  return new; -- un aviso que falla nunca frena una reserva
end $$;
create trigger orders_push after update of items on public.orders
  for each row execute function public.trg_push_order();

revoke all on function public.trg_push_order() from public, anon, authenticated;
revoke all on function public.save_push_sub(text, text, text), public.drop_push_sub(text), public.test_push() from public, anon;
grant execute on function public.save_push_sub(text, text, text), public.drop_push_sub(text), public.test_push() to authenticated;
grant execute on function public.push_public_key() to anon, authenticated;
-- Después de instalar: cargar push_cfg (claves VAPID, secreto y URL de la función mats-push) y publicar
-- supabase/functions/mats-push sin verificación JWT. Las claves NO se guardan en el repo.


-- ===== 20261208250000_clienta_reagenda.sql =====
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


-- ===== 20261208260000_clientas.sql =====
-- Ficha de clientas, cumpleaños y «No vino» (como Luciana). Todo por negocio (business_id + RLS).
-- La clienta se identifica por los últimos 10 dígitos del teléfono (así +54 9 11… y 11… son la misma).

alter table public.bookings add column if not exists noshow boolean not null default false;

create table if not exists public.clients (
  business_id uuid not null references public.businesses (id) on delete cascade,
  phone       text not null check (phone ~ '^\d{6,10}$'),
  name        text not null default '' check (length(name) <= 80),
  birthday    text check (birthday is null or birthday ~ '^\d{2}-\d{2}$'), -- "MM-DD"
  notes       text not null default '' check (length(notes) <= 2000),
  updated_at  timestamptz not null default now(),
  primary key (business_id, phone)
);
alter table public.clients enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'clients' and policyname = 'clientas: equipo') then
    create policy "clientas: equipo" on public.clients for all
      using ((select public.is_member(business_id))) with check ((select public.is_member(business_id)));
  end if;
end $$;
grant select, insert, update, delete on public.clients to authenticated;

create or replace function public.phone_key(p text) returns text
language sql immutable set search_path = '' as $$
  select nullif(right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 10), '')
$$;

-- Resumen de clientas de un negocio (corre con los permisos de quien llama: RLS deja ver solo su negocio).
create or replace function public.clients_summary(p_business uuid)
returns table (phone text, name text, email text, visits int, spent numeric, last_at timestamptz,
               next_at timestamptz, noshows int, birthday text, notes text)
language sql stable security invoker set search_path = '' as $$
  with k as (
    select public.phone_key(b.customer->>'te') as ph, b.*, o.customer as oc
      from public.bookings b left join public.orders o on o.id = b.order_id
     where b.business_id = p_business and b.status <> 'bloqueado'
  ), g as (
    select ph,
           (array_agg(nullif(customer->>'n', '') order by starts_at desc))[1] as name,
           (array_agg(nullif(customer->>'em', '') order by starts_at desc) filter (where customer->>'em' <> ''))[1] as email,
           count(*) filter (where status = 'completado' and not noshow)::int as visits,
           coalesce(sum(price) filter (where status = 'completado' and not noshow), 0) as spent,
           max(starts_at) filter (where starts_at < now() and status in ('completado', 'reservado') and not noshow) as last_at,
           min(starts_at) filter (where starts_at >= now() and status in ('pendiente', 'reservado')) as next_at,
           count(*) filter (where noshow)::int as noshows,
           (array_agg(oc->>'cu' order by starts_at desc) filter (where coalesce(oc->>'cu', '') ~ '^\d{2}-\d{2}$'))[1] as cu
      from k where ph is not null group by ph
  )
  select coalesce(g.ph, c.phone), coalesce(nullif(c.name, ''), g.name, ''), g.email,
         coalesce(g.visits, 0), coalesce(g.spent, 0), g.last_at, g.next_at, coalesce(g.noshows, 0),
         coalesce(c.birthday, g.cu), coalesce(c.notes, '')
    from g full join (select * from public.clients where business_id = p_business) c on c.phone = g.ph
   order by 6 desc nulls last;
$$;

-- Marcar / desmarcar «No vino» (solo turnos que ya empezaron).
create or replace function public.bk_noshow(p_id uuid, p_val boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype;
begin
  select * into b from public.bookings where id = p_id for update;
  if not found then return false; end if;
  if not public.is_member(b.business_id) then raise exception 'NO_AUTORIZADO'; end if;
  if b.starts_at > now() then raise exception 'TODAVIA_NO_EMPEZO'; end if;
  if b.status not in ('reservado', 'completado', 'pendiente') then raise exception 'ESTADO_INVALIDO'; end if;
  update public.bookings set noshow = p_val where id = p_id;
  return true;
end $$;

revoke all on function public.clients_summary(uuid), public.bk_noshow(uuid, boolean) from public;
grant execute on function public.clients_summary(uuid), public.bk_noshow(uuid, boolean) to authenticated;
grant execute on function public.phone_key(text) to anon, authenticated;


-- ===== 20261208270000_espera_sobreturno_retoque.sql =====
-- Lista de espera, turnos cargados a mano / sobreturnos y retoques (cada uno con su interruptor por tienda).

-- Sobreturno: turno que el equipo carga a mano fuera de la agenda (otro horario, día cerrado, sin respetar
-- el intervalo). NUNCA puede pisar otro turno del mismo profesional: la regla bookings_no_overlap sigue mandando.
alter table public.bookings add column if not exists over boolean not null default false;
-- Retoque: cada cuántos días conviene volver para ese servicio (0 / null = no aplica).
alter table public.items add column if not exists retouch_days int check (retouch_days is null or retouch_days between 1 and 365);

-- Turno cargado a mano por el equipo (cliente que escribió por WhatsApp, o sobreturno).
create or replace function public.bk_manual(p_business uuid, p_start timestamptz, p_minutes int, p_service text,
  p_name text, p_phone text, p_price numeric default 0, p_staff uuid default null, p_item uuid default null, p_over boolean default false)
returns uuid language plpgsql security definer set search_path = '' as $$
declare i uuid; biz public.businesses%rowtype;
begin
  if not public.is_member(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  select * into biz from public.businesses where id = p_business;
  if coalesce(biz.features->>'sobreturno', case when biz.plan = 'pro' then 'true' else 'false' end) <> 'true' then
    raise exception 'SOBRETURNO_DESACTIVADO';
  end if;
  if p_minutes is null or p_minutes < 5 or p_minutes > 720 then raise exception 'DURACION_INVALIDA'; end if;
  if coalesce(trim(p_name), '') = '' or length(p_name) > 80 or length(coalesce(p_phone, '')) > 30 then raise exception 'FALTAN_DATOS'; end if;
  if p_staff is not null and not exists (select 1 from public.staff where id = p_staff and business_id = p_business) then
    raise exception 'PROFESIONAL_INVALIDO';
  end if;
  begin
    insert into public.bookings (business_id, item_id, staff_id, service, starts_at, ends_at, status, pay_mode, price, due, customer, note, over, confirmed_at)
    values (p_business, p_item, p_staff, left(coalesce(nullif(trim(p_service), ''), 'Turno'), 120), p_start,
            p_start + make_interval(mins => p_minutes), 'reservado', 'total', greatest(0, coalesce(p_price, 0)), 0,
            jsonb_build_object('n', trim(p_name), 'te', coalesce(p_phone, '')),
            case when p_over then 'Sobreturno' else 'Cargado a mano' end, coalesce(p_over, false), now())
    returning id into i;
  exception when exclusion_violation then raise exception 'TURNO_OCUPADO';
  end;
  return i;
end $$;

-- Lista de espera.
create table if not exists public.waitlist (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  item_id     uuid references public.items (id) on delete set null,
  service     text not null default '' check (length(service) <= 120),
  name        text not null check (length(name) between 1 and 80),
  phone       text not null check (length(phone) between 6 and 30),
  pref        text not null default '' check (length(pref) <= 200),
  status      text not null default 'esperando' check (status in ('esperando', 'avisada', 'listo')),
  created_at  timestamptz not null default now()
);
create index if not exists waitlist_biz on public.waitlist (business_id, status, created_at);
alter table public.waitlist enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'waitlist' and policyname = 'espera: equipo') then
    create policy "espera: equipo" on public.waitlist for all
      using ((select public.is_member(business_id))) with check ((select public.is_member(business_id)));
  end if;
end $$;
grant select, insert, update, delete on public.waitlist to authenticated;

create or replace function public.wl_join(p_slug text, p_item uuid, p_name text, p_phone text, p_pref text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare biz public.businesses%rowtype; it public.items%rowtype; ph text;
begin
  select * into biz from public.businesses where slug = p_slug and status = 'active' and (active_until is null or active_until > now());
  if not found then raise exception 'TIENDA_NO_DISPONIBLE'; end if;
  if coalesce(biz.features->>'espera', case when biz.plan = 'pro' then 'true' else 'false' end) <> 'true' then raise exception 'ESPERA_DESACTIVADA'; end if;
  ph := public.phone_key(p_phone);
  if coalesce(trim(p_name), '') = '' or ph is null or length(ph) < 6 then raise exception 'FALTAN_DATOS'; end if;
  select * into it from public.items where id = p_item and business_id = biz.id;
  -- Freno anti-abuso: máximo 3 pedidos activos por teléfono y 200 en total por tienda.
  if (select count(*) from public.waitlist w where w.business_id = biz.id and w.status = 'esperando' and public.phone_key(w.phone) = ph) >= 3
     or (select count(*) from public.waitlist w where w.business_id = biz.id and w.status = 'esperando') >= 200 then
    raise exception 'DEMASIADOS_PEDIDOS';
  end if;
  insert into public.waitlist (business_id, item_id, service, name, phone, pref)
  values (biz.id, it.id, coalesce(it.name, ''), left(trim(p_name), 80), left(trim(p_phone), 30), left(coalesce(trim(p_pref), ''), 200));
  return true;
end $$;

revoke all on function public.bk_manual(uuid, timestamptz, int, text, text, text, numeric, uuid, uuid, boolean), public.wl_join(text, uuid, text, text, text) from public;
grant execute on function public.bk_manual(uuid, timestamptz, int, text, text, text, numeric, uuid, uuid, boolean) to authenticated;
grant execute on function public.wl_join(text, uuid, text, text, text) to anon, authenticated;


-- ===== 20261208280000_fidelidad_cupones_giftcards.sql =====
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


-- ===== 20261208290000_equipo_panel.sql =====
-- Equipo con permisos, extras del panel (música, frase del día, soporte) y config de la plataforma.

alter table public.businesses add column if not exists panel jsonb not null default '{}'::jsonb;

-- Config de Mats (una sola fila): WhatsApp de soporte que ven los dueños.
create table if not exists public.platform_cfg (
  id         int primary key default 1 check (id = 1),
  support_wa text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.platform_cfg (id) values (1) on conflict do nothing;
alter table public.platform_cfg enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'platform_cfg' and policyname = 'cfg: leer') then
    create policy "cfg: leer" on public.platform_cfg for select using (auth.uid() is not null);
    create policy "cfg: plataforma edita" on public.platform_cfg for update
      using ((select public.is_platform_admin())) with check ((select public.is_platform_admin()));
  end if;
end $$;
grant select, update on public.platform_cfg to authenticated;

-- El dueño suma a alguien de su equipo (con email y contraseña) y elige qué puede ver.
create or replace function public.team_invite(p_business uuid, p_email text, p_password text, p_name text, p_perms jsonb)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare v_uid uuid; v_email text := lower(trim(p_email)); biz public.businesses%rowtype;
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  select * into biz from public.businesses where id = p_business;
  if not public.feat_on(biz, 'invitados') then raise exception 'EQUIPO_DESACTIVADO'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'EMAIL_INVALIDO'; end if;
  if (select count(*) from public.business_members where business_id = p_business and role <> 'owner') >= 10 then
    raise exception 'LIMITE_EQUIPO';
  end if;
  select id into v_uid from auth.users where lower(email) = v_email limit 1;
  if v_uid is null then
    if coalesce(length(p_password), 0) < 8 then raise exception 'CLAVE_CORTA'; end if;
    v_uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
      extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid,
      jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true),
      'email', v_uid::text, now(), now(), now());
  end if;
  if exists (select 1 from public.business_members where business_id = p_business and user_id = v_uid) then
    raise exception 'YA_ES_DEL_EQUIPO';
  end if;
  insert into public.business_members (business_id, user_id, role, perms, display_name)
  values (p_business, v_uid, 'guest', coalesce(p_perms, '{}'::jsonb), left(coalesce(trim(p_name), ''), 60));
  return v_uid;
end $$;

-- Lista del equipo con su email (solo el dueño).
create or replace function public.team_list(p_business uuid)
returns table (user_id uuid, email text, role text, perms jsonb, display_name text)
language sql stable security definer set search_path = public as $$
  select m.user_id, u.email::text, m.role, m.perms, m.display_name
    from public.business_members m join auth.users u on u.id = m.user_id
   where m.business_id = p_business and public.is_owner(p_business)
   order by m.role = 'owner' desc, m.created_at;
$$;

revoke all on function public.team_invite(uuid, text, text, text, jsonb), public.team_list(uuid) from public, anon;
grant execute on function public.team_invite(uuid, text, text, text, jsonb), public.team_list(uuid) to authenticated;


-- ===== 20261208300000_calendario.sql =====
-- Google Calendar (gratis): feed .ics privado por tienda. El dueño lo suscribe una vez en Google Calendar
-- y los turnos aparecen solos. El link lleva una clave secreta que se puede regenerar.

create table if not exists public.cal_keys (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  key         text not null default encode(extensions.gen_random_bytes(24), 'hex'),
  created_at  timestamptz not null default now()
);
alter table public.cal_keys enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'cal_keys' and policyname = 'cal: dueño') then
    create policy "cal: dueño" on public.cal_keys for all
      using ((select public.is_owner(business_id))) with check ((select public.is_owner(business_id)));
  end if;
end $$;
grant select, insert, update, delete on public.cal_keys to authenticated;

-- Turnos para el feed (desde hace 30 días hasta 120 adelante), solo con la clave correcta y el interruptor prendido.
create or replace function public.cal_feed(p_slug text, p_key text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare biz public.businesses%rowtype;
begin
  select * into biz from public.businesses where slug = p_slug;
  if not found or not public.feat_on(biz, 'gcal') then return null; end if;
  if not exists (select 1 from public.cal_keys where business_id = biz.id and key = p_key and length(p_key) >= 32) then return null; end if;
  return jsonb_build_object('name', biz.name, 'tz', biz.tz, 'bookings', coalesce((
    select jsonb_agg(jsonb_build_object('id', b.id, 's', b.starts_at, 'e', b.ends_at, 'service', b.service, 'status', b.status,
                                        'n', b.customer->>'n', 'te', b.customer->>'te', 'note', b.note) order by b.starts_at)
      from public.bookings b
     where b.business_id = biz.id and b.status in ('pendiente', 'reservado', 'completado', 'bloqueado')
       and b.starts_at > now() - interval '30 days' and b.starts_at < now() + interval '120 days'), '[]'::jsonb));
end $$;
revoke all on function public.cal_feed(text, text) from public;
grant execute on function public.cal_feed(text, text) to anon, authenticated;

-- order_view avisa si la tienda tiene Google Calendar (botón «Agendar» para la clienta).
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
                                   'codes', public.feat_on(b, 'cupones') or public.feat_on(b, 'giftcards'),
                                   'gcal', public.feat_on(b, 'gcal')),
    'bookings', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'service', k.service, 's', k.starts_at, 'e', k.ends_at,
                                                              'status', k.status, 'staff', k.staff_id, 'moves', k.moves) order by k.starts_at)
                          from public.bookings k where k.order_id = o.id), '[]'::jsonb))
  from public.orders o join public.businesses b on b.id = o.business_id
  where o.access_token = p_token and length(p_token) >= 32;
$$;

-- ===== 20261209010000_pie_mats.sql =====
-- Pie de página Multi Mats: el WhatsApp de Mats se puede leer sin sesión (solo ese dato).
create or replace function public.mats_contact()
returns text language sql stable security definer set search_path = public as $$
  select coalesce(support_wa, '') from public.platform_cfg where id = 1
$$;
grant execute on function public.mats_contact() to anon, authenticated;

-- ===== 20261209020000_novedades.sql =====
-- Novedades del Inicio: cada aviso (pedido nuevo, etc.) se marca como leído y deja de aparecer.
create table if not exists public.notice_seen (
  business_id uuid not null references public.businesses(id) on delete cascade,
  ref text not null check (length(ref) between 1 and 80),
  seen_at timestamptz not null default now(),
  primary key (business_id, ref)
);
alter table public.notice_seen enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'notice_seen' and policyname = 'seen: equipo') then
    create policy "seen: equipo" on public.notice_seen for all
      using (public.is_member(business_id)) with check (public.is_member(business_id));
  end if;
end $$;
grant select, insert, delete on public.notice_seen to authenticated;

-- ===== 20261209030000_turnero_blindado.sql =====
-- Turnero blindado: nadie puede llenar la agenda con reservas falsas sin pagar.
-- 1) Teléfono válido (8 a 15 números). 2) Máximo 2 reservas sin pagar por teléfono en cada tienda.
-- 3) Freno por tienda: máx. 15 reservas nuevas cada 10 minutos y 80 turnos sin pagar a la vez.
-- Los turnos sin pagar igual vencen solos según «horas para pagar» (bk_expire) y el dueño puede rechazarlos.
create index if not exists orders_biz_created on public.orders (business_id, created_at desc);

create or replace function public.order_guard(p_business uuid, p_phone text)
returns void language plpgsql security definer set search_path = '' as $$
declare digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'); k text := public.phone_key(p_phone);
begin
  if length(digits) not between 8 and 15 then raise exception 'TELEFONO_INVALIDO'; end if;
  if (select count(*) from public.orders o
       where o.business_id = p_business and o.pay_status = 'pendiente'
         and public.phone_key(o.customer->>'te') = k
         and exists (select 1 from public.bookings b where b.order_id = o.id and b.status = 'pendiente')) >= 2 then
    raise exception 'DEMASIADAS_RESERVAS';
  end if;
  if (select count(*) from public.orders where business_id = p_business and created_at > now() - interval '10 minutes') >= 15
     or (select count(*) from public.bookings where business_id = p_business and status = 'pendiente' and ends_at > now()) >= 80 then
    raise exception 'MUCHAS_RESERVAS';
  end if;
end $$;
revoke all on function public.order_guard(uuid, text) from public, anon, authenticated;
-- place_order llama al freno justo después de vencer los turnos sin pagar.
do $$ declare d text; begin
  d := pg_get_functiondef('public.place_order'::regproc);
  if position('order_guard' in d) = 0 then
    d := replace(d, '  perform public.bk_expire(biz.id);', E'  perform public.bk_expire(biz.id);\n  perform public.order_guard(biz.id, p_customer->>''te'');');
    execute d;
  end if;
end $$;

-- ===== 20261209040000_mp_auto.sql =====
-- Mercado Pago automático: cada tienda guarda su clave (Access Token) y nadie la puede leer desde la web.
-- La función mats-mp crea el pago y, cuando Mercado Pago avisa, consulta el pago real y confirma el turno solo.
alter table public.orders add column if not exists mp_payment text;

create table if not exists public.mp_keys (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  token text not null,
  updated_at timestamptz not null default now()
);
alter table public.mp_keys enable row level security; -- sin políticas: solo el servidor (service_role) la lee
revoke all on public.mp_keys from anon, authenticated;

-- El dueño guarda o borra su clave; queda marcado en payments.mpauto (sin la clave).
create or replace function public.mp_set_token(p_business uuid, p_token text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare t text := trim(coalesce(p_token, ''));
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  if t = '' then
    delete from public.mp_keys where business_id = p_business;
    update public.businesses set payments = coalesce(payments, '{}'::jsonb) - 'mpauto' where id = p_business;
    return false;
  end if;
  if t !~ '^APP_USR-[A-Za-z0-9_-]{20,200}$' then raise exception 'CLAVE_MP_INVALIDA'; end if;
  insert into public.mp_keys (business_id, token) values (p_business, t)
    on conflict (business_id) do update set token = excluded.token, updated_at = now();
  update public.businesses set payments = coalesce(payments, '{}'::jsonb) || '{"mpauto": true, "mp": true}'::jsonb where id = p_business;
  return true;
end $$;
grant execute on function public.mp_set_token(uuid, text) to authenticated;

-- Confirmación por pago aprobado (solo la llama la función del servidor). Idempotente.
create or replace function public.mp_confirm(p_order uuid, p_payment text, p_amount numeric)
returns text language plpgsql security definer set search_path = '' as $$
declare o public.orders%rowtype;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then return 'sin_pedido'; end if;
  if o.pay_status = 'pagado' then return 'ya_pagado'; end if;
  if p_amount + 0.5 < o.due then return 'monto_menor'; end if;
  begin
    update public.bookings set status = 'reservado', confirmed_at = now()
     where order_id = p_order and status in ('pendiente', 'vencido');
  exception when exclusion_violation then
    update public.orders set mp_payment = p_payment, pay_status = 'pagado' where id = p_order;
    return 'pagado_turno_ocupado';
  end;
  update public.orders set pay_status = 'pagado', status = 'confirmado', mp_payment = p_payment where id = p_order;
  return 'ok';
end $$;
revoke all on function public.mp_confirm(uuid, text, numeric) from public, anon, authenticated;
grant execute on function public.mp_confirm(uuid, text, numeric) to service_role;

-- ===== 20261209050000_indices.sql =====
-- Prueba de carga (20 tiendas): índices para claves sin índice y funciones de triggers sin acceso público.
create index if not exists bookings_staff_idx on public.bookings (staff_id);
create index if not exists bookings_item_idx on public.bookings (item_id);
create index if not exists items_staff_idx on public.items (staff_id);
create index if not exists push_subs_user_idx on public.push_subs (user_id);
create index if not exists reviews_business_idx on public.reviews (business_id);
create index if not exists staff_user_idx on public.staff (user_id);
create index if not exists staff_items_item_idx on public.staff_items (item_id);
create index if not exists waitlist_item_idx on public.waitlist (item_id);
alter function public.media_business set search_path = public;
alter function public.biz_live set search_path = public;
revoke execute on function public.guard_business_platform_fields() from anon, authenticated, public;
revoke execute on function public.guard_items_limit() from anon, authenticated, public;
revoke execute on function public.guard_staff_limit() from anon, authenticated, public;

-- ===== 20261209060000_carga_100.sql =====
-- Prueba de 100 tiendas × 10 profesionales:
-- 1) El freno anti reservas falsas crece con la cantidad de profesionales activos (15 cada 10 min y 80 sin pagar, POR profesional).
-- 2) El aviso push de pedido nuevo respeta el interruptor «push» de cada tienda.
create or replace function public.order_guard(p_business uuid, p_phone text)
returns void language plpgsql security definer set search_path = '' as $$
declare digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'); k text := public.phone_key(p_phone);
  pros int := greatest(1, (select count(*) from public.staff where business_id = p_business and active));
begin
  if length(digits) not between 8 and 15 then raise exception 'TELEFONO_INVALIDO'; end if;
  if (select count(*) from public.orders o
       where o.business_id = p_business and o.pay_status = 'pendiente'
         and public.phone_key(o.customer->>'te') = k
         and exists (select 1 from public.bookings b where b.order_id = o.id and b.status = 'pendiente')) >= 2 then
    raise exception 'DEMASIADAS_RESERVAS';
  end if;
  if (select count(*) from public.orders where business_id = p_business and created_at > now() - interval '10 minutes') >= 15 * pros
     or (select count(*) from public.bookings where business_id = p_business and status = 'pendiente' and ends_at > now()) >= 80 * pros then
    raise exception 'MUCHAS_RESERVAS';
  end if;
end $$;
revoke all on function public.order_guard(uuid, text) from public, anon, authenticated;

create or replace function public.trg_push_order()
 returns trigger language plpgsql security definer set search_path to 'public', 'extensions' as $function$
declare c record; b public.businesses%rowtype;
begin
  if old.items = '[]'::jsonb and new.items <> '[]'::jsonb then
    select * into b from public.businesses where id = new.business_id;
    if not public.feat_on(b, 'push') then return new; end if;
    select * into c from public.push_cfg where id = 1;
    if found then
      perform net.http_post(url := c.url,
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
        body := jsonb_build_object('kind', 'order', 'order', new.id));
    end if;
  end if;
  return new;
exception when others then
  return new;
end $function$;

-- ===== 20261209070000_horario_profesional.sql =====
-- Horario propio por profesional (días, horas y francos/vacaciones). Si no tiene, usa el de la tienda.
-- staff.hours = {"days": {"1": {"on":true,"from":"10:00","to":"19:00"}, ...}, "off": ["2026-12-24", ...]}
alter table public.staff add column if not exists hours jsonb;

create or replace function public.bk_slot_staff(p_business uuid, p_start timestamptz, p_end timestamptz, p_staff uuid)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  biz public.businesses%rowtype; h jsonb; c jsonb; l timestamp; le timestamp; d jsonb;
  st int; fr time; t2 time; mins int;
begin
  if p_staff is not null then
    select hours into h from public.staff where id = p_staff and business_id = p_business;
  end if;
  if h is null or jsonb_typeof(h->'days') <> 'object' then
    -- Sin horario propio: misma regla de siempre, más los francos del profesional si tiene.
    if not public.bk_slot_ok(p_business, p_start, p_end) then return false; end if;
    if h is not null then
      select * into biz from public.businesses where id = p_business;
      if coalesce(h->'off', '[]'::jsonb) ? to_char((p_start at time zone biz.tz)::date, 'YYYY-MM-DD') then return false; end if;
    end if;
    return true;
  end if;
  select * into biz from public.businesses where id = p_business;
  if not found then return false; end if;
  c := biz.booking;
  l := p_start at time zone biz.tz; le := p_end at time zone biz.tz;
  st := greatest(5, coalesce(nullif(c->>'step', '')::int, 30));
  if p_start < now() + make_interval(mins => (coalesce(nullif(c->>'lead', '')::numeric, 2) * 60)::int) then return false; end if;
  if p_start > now() + make_interval(days => coalesce(nullif(c->>'ahead', '')::int, 30) + 1) then return false; end if;
  if le::date <> l::date then return false; end if;
  if coalesce(c->'off', '[]'::jsonb) ? to_char(l::date, 'YYYY-MM-DD') then return false; end if;
  if coalesce(h->'off', '[]'::jsonb) ? to_char(l::date, 'YYYY-MM-DD') then return false; end if;
  d := h->'days'->(extract(dow from l)::int::text);
  if d is null or coalesce(d->>'on', 'false') <> 'true' then return false; end if;
  fr := (d->>'from')::time; t2 := (d->>'to')::time;
  if l::time < fr or le::time > t2 then return false; end if;
  mins := (extract(epoch from (l::time - fr)) / 60)::int;
  return mins % st = 0;
end $$;
revoke all on function public.bk_slot_staff(uuid, timestamptz, timestamptz, uuid) from public, anon, authenticated;

-- place_order y el cambio de turno de la clienta validan con el horario del profesional.
do $do$
declare src text;
begin
  select pg_get_functiondef('public.place_order(text,text,text,jsonb,jsonb)'::regprocedure) into src;
  if position('bk_slot_staff' in src) = 0 then
    src := replace(src, 'public.bk_slot_ok(biz.id, s, e)', 'public.bk_slot_staff(biz.id, s, e, v_staff)');
    execute src;
  end if;
  select pg_get_functiondef('public.bk_client_change(text,uuid,timestamptz)'::regprocedure) into src;
  if position('bk_slot_staff' in src) = 0 then
    src := replace(src, 'public.bk_slot_ok(biz.id, p_start, p_start + dur)', 'public.bk_slot_staff(biz.id, p_start, p_start + dur, b.staff_id)');
    execute src;
  end if;
end $do$;

-- ===== 20261209080000_vender.sql =====
-- Para vender Multi Mats: precio y prueba gratis en la página principal, solicitudes de alta
-- que Mats aprueba con un toque, y cobro del abono mensual con la cuenta de Mercado Pago de Mats.

alter table public.platform_cfg add column if not exists price_month numeric;
alter table public.platform_cfg add column if not exists trial_days int not null default 15;
alter table public.platform_cfg add column if not exists plan_days int not null default 30;

-- Clave de Mercado Pago de Mats (para cobrar los abonos). Sin políticas: solo funciones.
create table if not exists public.platform_secrets (id int primary key check (id = 1), mp_token text, updated_at timestamptz default now());
alter table public.platform_secrets enable row level security;
insert into public.platform_secrets (id) values (1) on conflict do nothing;

-- Datos públicos para la página de venta (sin nada secreto).
create or replace function public.mats_offer()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('wa', coalesce(support_wa, ''), 'price', price_month, 'trial', trial_days,
                            'mp', exists (select 1 from public.platform_secrets where id = 1 and mp_token is not null))
  from public.platform_cfg where id = 1
$$;

create or replace function public.platform_set_mp(p_token text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  if p_token is not null and p_token !~ '^APP_USR-[A-Za-z0-9_-]{20,200}$' then raise exception 'CLAVE_INVALIDA'; end if;
  update public.platform_secrets set mp_token = p_token, updated_at = now() where id = 1;
  return p_token is not null;
end $$;
revoke all on function public.platform_set_mp(text) from public, anon;
grant execute on function public.platform_set_mp(text) to authenticated;
grant execute on function public.mats_offer() to anon, authenticated;

-- Solicitudes de alta (prueba gratis). Las ve y aprueba solo Mats.
create table if not exists public.signups (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  business text not null,
  slug text not null,
  owner text not null,
  email text not null,
  phone text not null,
  city text,
  status text not null default 'nueva' check (status in ('nueva', 'aprobada', 'descartada')),
  business_id uuid references public.businesses(id) on delete set null
);
create index if not exists signups_created on public.signups (created_at desc);
alter table public.signups enable row level security;
create policy "signups: plataforma lee" on public.signups for select using (public.is_platform_admin());
create policy "signups: plataforma edita" on public.signups for update using (public.is_platform_admin());

create or replace function public.signup_request(p_business text, p_slug text, p_owner text, p_email text, p_phone text, p_city text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_slug text := lower(trim(p_slug)); v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
        v_email text := lower(trim(coalesce(p_email, '')));
begin
  if length(trim(coalesce(p_business, ''))) not between 2 and 60 or length(trim(coalesce(p_owner, ''))) not between 2 and 60 then
    raise exception 'FALTAN_DATOS';
  end if;
  if v_slug !~ '^[a-z0-9]([a-z0-9-]{1,28})[a-z0-9]$' or v_slug in ('admin', 'plataforma', 'login', 'pedido', 'empezar', 'api', 'cal', 'auth', 'restablecer') then
    raise exception 'LINK_INVALIDO';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 120 then raise exception 'EMAIL_INVALIDO'; end if;
  if length(v_phone) not between 8 and 15 then raise exception 'TELEFONO_INVALIDO'; end if;
  if exists (select 1 from public.businesses where slug = v_slug)
     or exists (select 1 from public.signups where slug = v_slug and status = 'nueva') then
    raise exception 'LINK_USADO';
  end if;
  -- Freno anti abuso: 2 por email/teléfono por día y 40 por hora en total.
  if (select count(*) from public.signups where (email = v_email or phone = v_phone) and created_at > now() - interval '1 day') >= 2
     or (select count(*) from public.signups where created_at > now() - interval '1 hour') >= 40 then
    raise exception 'DEMASIADAS_SOLICITUDES';
  end if;
  insert into public.signups (business, slug, owner, email, phone, city)
  values (trim(p_business), v_slug, trim(p_owner), v_email, v_phone, nullif(left(trim(coalesce(p_city, '')), 60), ''));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.signup_request(text, text, text, text, text, text) from public;
grant execute on function public.signup_request(text, text, text, text, text, text) to anon, authenticated;

-- Mats aprueba: crea la tienda con contenido de muestra y X días de prueba.
create or replace function public.platform_approve_signup(p_id uuid, p_password text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s public.signups%rowtype; v_biz uuid; d int;
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  select * into s from public.signups where id = p_id and status = 'nueva' for update;
  if not found then raise exception 'SOLICITUD_NO_ENCONTRADA'; end if;
  v_biz := public.platform_create_business(s.slug, s.business, s.email, p_password, 'free');
  perform public.platform_seed_business(v_biz);
  select trial_days into d from public.platform_cfg where id = 1;
  update public.businesses
     set active_until = now() + make_interval(days => coalesce(d, 15)),
         contact = coalesce(contact, '{}'::jsonb) || jsonb_build_object('whatsapp', s.phone)
   where id = v_biz;
  update public.signups set status = 'aprobada', business_id = v_biz where id = p_id;
  return v_biz;
end $$;
revoke all on function public.platform_approve_signup(uuid, text) from public, anon;
grant execute on function public.platform_approve_signup(uuid, text) to authenticated;

-- Abonos pagados por Mercado Pago (uno por pago, nunca dos veces).
create table if not exists public.plan_payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  mp_payment text not null unique,
  amount numeric not null,
  days int not null,
  created_at timestamptz not null default now()
);
create index if not exists plan_payments_biz on public.plan_payments (business_id, created_at desc);
alter table public.plan_payments enable row level security;
create policy "plan_payments: dueño y plataforma leen" on public.plan_payments for select
  using (public.is_owner(business_id) or public.is_platform_admin());

create or replace function public.abono_confirm(p_biz uuid, p_payment text, p_amount numeric)
returns text language plpgsql security definer set search_path = public as $$
declare c public.platform_cfg%rowtype;
begin
  select * into c from public.platform_cfg where id = 1;
  if c.price_month is null or p_amount + 0.5 < c.price_month then return 'monto_menor'; end if;
  begin
    insert into public.plan_payments (business_id, mp_payment, amount, days) values (p_biz, p_payment, p_amount, c.plan_days);
  exception when unique_violation then return 'ya_pagado';
  end;
  update public.businesses
     set active_until = greatest(now(), coalesce(active_until, now())) + make_interval(days => c.plan_days),
         status = 'active', plan = 'pro'
   where id = p_biz;
  return 'ok';
end $$;
revoke all on function public.abono_confirm(uuid, text, numeric) from public, anon, authenticated;
grant execute on function public.abono_confirm(uuid, text, numeric) to service_role;

-- ===== 20261209090000_recordatorios.sql =====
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

select cron.schedule('mats-recordar', '7 * * * *', $c$
  select net.http_post(url := replace(c.url, '/mats-push', '/mats-recordar'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret), body := '{}'::jsonb)
  from public.push_cfg c where c.id = 1
$c$);

-- ===== 20261209100000_tu_turno.sql =====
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

-- ===== 20261209110000_giftcards_luciana.sql =====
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


-- ===== 20261209150000_academia.sql =====
-- Academia + campus por tienda (traída de Luciana Moyano Academy).
-- Cada tabla lleva business_id: nada se comparte entre tiendas.

-- Límite de cursos por tienda (lo fija Mats en el panel maestro).
alter table public.businesses add column if not exists max_courses integer default 3;

-- ¿La tienda tiene prendido un módulo? (misma regla que lib/features.ts → hasFeature)
create or replace function public.biz_feature(p_business uuid, p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select case when jsonb_typeof(b.features -> p_key) = 'boolean' then (b.features ->> p_key)::boolean end
       from public.businesses b where b.id = p_business),
    (select coalesce((c.plans -> b.plan) ? p_key, false)
       from public.businesses b left join public.platform_cfg c on c.id = 1 where b.id = p_business),
    false)
$$;

-- Academia abierta al público: tienda activa + módulo academia prendido.
create or replace function public.aca_open(p_business uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.businesses b where b.id = p_business and public.biz_live(b.status, b.active_until))
     and public.biz_feature(p_business, 'academia')
$$;

-- Contenido de la academia (textos, cursos, clases, configuración): un JSON por clave, igual que Luciana.
create table if not exists public.academia_cfg (
  business_id uuid not null references public.businesses(id) on delete cascade,
  key text not null,
  val jsonb,
  updated_at timestamptz default now(),
  primary key (business_id, key)
);
create table if not exists public.academia_courses (
  business_id uuid not null references public.businesses(id) on delete cascade,
  id text not null,
  sort integer default 0,
  active boolean default true,
  data jsonb,
  updated_at timestamptz default now(),
  primary key (business_id, id)
);
create table if not exists public.academia_students (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text, email text, wa text, course_id text,
  status text default 'reservado',
  plan text,
  data jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);
create index if not exists academia_students_biz on public.academia_students (business_id, created_at desc);
create index if not exists academia_students_user on public.academia_students (user_id);
create table if not exists public.academia_progress (
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null,
  done boolean default true,
  primary key (business_id, user_id, lesson_id)
);
create table if not exists public.academia_certs (
  business_id uuid not null references public.businesses(id) on delete cascade,
  code text not null,
  user_id uuid default auth.uid(),
  data jsonb,
  created_at timestamptz default now(),
  primary key (business_id, code)
);

alter table public.academia_cfg enable row level security;
alter table public.academia_courses enable row level security;
alter table public.academia_students enable row level security;
alter table public.academia_progress enable row level security;
alter table public.academia_certs enable row level security;

do $$ begin
  -- contenido: lo ve cualquiera si la academia está abierta; lo edita el dueño
  if not exists (select 1 from pg_policies where tablename = 'academia_cfg' and policyname = 'aca_cfg_read') then
    create policy aca_cfg_read on public.academia_cfg for select using (public.aca_open(business_id) or public.is_member(business_id));
    create policy aca_cfg_write on public.academia_cfg for all using (public.is_owner(business_id)) with check (public.is_owner(business_id));
    create policy aca_courses_read on public.academia_courses for select using (public.aca_open(business_id) or public.is_member(business_id));
    create policy aca_courses_write on public.academia_courses for all using (public.is_owner(business_id)) with check (public.is_owner(business_id));
    -- alumnas: el dueño ve las suyas; cada alumna solo sus inscripciones
    create policy aca_st_owner on public.academia_students for all using (public.is_owner(business_id)) with check (public.is_owner(business_id));
    create policy aca_st_self on public.academia_students for select using (user_id = auth.uid());
    create policy aca_pg_self on public.academia_progress for all
      using (user_id = auth.uid() or public.is_owner(business_id))
      with check (user_id = auth.uid() and exists (select 1 from public.academia_students s where s.business_id = academia_progress.business_id and s.user_id = auth.uid()));
    -- certificados: verificables por código (públicos), los emite la alumna de esa academia
    create policy aca_cert_read on public.academia_certs for select using (true);
    create policy aca_cert_ins on public.academia_certs for insert
      with check (exists (select 1 from public.academia_students s where s.business_id = academia_certs.business_id and s.user_id = auth.uid() and s.status in ('pagado', 'senia')));
    create policy aca_cert_owner on public.academia_certs for all using (public.is_owner(business_id)) with check (public.is_owner(business_id));
  end if;
end $$;

-- Límite de cursos: cuenta los cursos propios guardados en el estado de la academia.
create or replace function public.guard_academia_courses()
returns trigger language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  if new.key <> 'state' or public.is_platform_admin() then return new; end if;
  select max_courses into lim from public.businesses where id = new.business_id;
  if lim is null then return new; end if;
  select count(*) into n from jsonb_array_elements(coalesce(new.val -> 'courses', '[]'::jsonb)) c where coalesce(c ->> 'src', '') = '';
  if n > lim then raise exception 'LIMITE_CURSOS: %', lim; end if;
  return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'trg_guard_academia_courses') then
    create trigger trg_guard_academia_courses before insert or update on public.academia_cfg
      for each row execute function public.guard_academia_courses();
  end if;
end $$;
revoke execute on function public.guard_academia_courses() from anon, authenticated, public;

-- Solo la plataforma cambia el límite de cursos.
create or replace function public.guard_business_platform_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_platform_admin() and (
       new.plan is distinct from old.plan
    or new.status is distinct from old.status
    or new.features is distinct from old.features
    or new.slug is distinct from old.slug
    or new.active_until is distinct from old.active_until
    or new.max_items is distinct from old.max_items
    or new.max_staff is distinct from old.max_staff
    or new.max_courses is distinct from old.max_courses) then
    raise exception 'SOLO_PLATAFORMA';
  end if;
  return new;
end $$;

-- Pre-reserva de una compradora (sin cuenta), igual que Luciana.
create or replace function public.academia_reserve(p_business uuid, p_course text, p_name text, p_email text, p_wa text, p_plan text, p_extra jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_email text := lower(trim(p_email)); v_s jsonb := coalesce(p_extra -> 's', '{}'::jsonb);
begin
  if not public.aca_open(p_business) then raise exception 'ACADEMIA_CERRADA'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'EMAIL_INVALIDO'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'FALTA_NOMBRE'; end if;
  if (select count(*) from public.academia_students where business_id = p_business and email = v_email and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'DEMASIADOS_INTENTOS';
  end if;
  -- la compradora nunca se da el acceso sola
  if coalesce(v_s ->> 'st', '') not in ('reservado', 'pendiente') then v_s := jsonb_set(v_s, '{st}', '"reservado"'); end if;
  v_s := v_s - 'exp';
  insert into public.academia_students (business_id, name, email, wa, course_id, status, plan, data)
  values (p_business, left(trim(p_name), 80), v_email, left(regexp_replace(coalesce(p_wa, ''), '\D', '', 'g'), 20), left(p_course, 40),
          v_s ->> 'st', left(p_plan, 20), jsonb_build_object('s', v_s))
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

-- La compradora actualiza su inscripción (comprobante, cuota) con su id + email. Nunca se aprueba sola.
create or replace function public.academia_sync(p_business uuid, p_id bigint, p_email text, p_s jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare r public.academia_students; v_s jsonb := coalesce(p_s, '{}'::jsonb); v_old jsonb;
begin
  select * into r from public.academia_students where id = p_id and business_id = p_business;
  if not found then raise exception 'NO_ENCONTRADO'; end if;
  if not (r.user_id = auth.uid() or lower(r.email) = lower(trim(coalesce(p_email, ''))) ) then raise exception 'NO_AUTORIZADO'; end if;
  v_old := coalesce(r.data -> 's', '{}'::jsonb);
  -- estado y vencimiento los decide el dueño
  if r.status in ('pagado', 'senia', 'rechazado') or coalesce(v_s ->> 'st', '') not in ('reservado', 'pendiente') then
    v_s := jsonb_set(v_s, '{st}', to_jsonb(r.status));
  end if;
  if v_old ? 'exp' then v_s := jsonb_set(v_s, '{exp}', v_old -> 'exp'); else v_s := v_s - 'exp'; end if;
  if v_old ? 'pays' then v_s := jsonb_set(v_s, '{pays}', v_old -> 'pays'); end if;
  update public.academia_students
     set data = jsonb_set(coalesce(data, '{}'::jsonb), '{s}', v_s), status = v_s ->> 'st'
   where id = p_id;
end $$;

-- Aprobar acceso: crea (o reutiliza) el usuario de la alumna con clave temporal. Solo el dueño de esa tienda.
create or replace function public.academia_grant(p_student bigint)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r public.academia_students; v_uid uuid; v_pass text; v_existing boolean := false;
begin
  select * into r from public.academia_students where id = p_student;
  if not found then return jsonb_build_object('ok', false, 'error', 'No encontrada'); end if;
  if not public.is_owner(r.business_id) then return jsonb_build_object('ok', false, 'error', 'Sin permiso'); end if;
  if coalesce(r.email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'Email inválido'); end if;
  select id into v_uid from auth.users where lower(email) = lower(r.email) limit 1;
  if v_uid is null then
    v_pass := upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
    v_uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', lower(r.email),
      crypt(v_pass, gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb, '{"must_change": true}'::jsonb, now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, jsonb_build_object('sub', v_uid::text, 'email', lower(r.email), 'email_verified', true),
      'email', v_uid::text, now(), now(), now());
  else
    v_existing := true;
  end if;
  update public.academia_students set user_id = v_uid where id = p_student;
  return jsonb_build_object('ok', true, 'existing', v_existing, 'password', v_pass, 'login', lower(r.email));
end $$;

revoke all on function public.academia_grant(bigint) from public, anon;
grant execute on function public.academia_grant(bigint) to authenticated;
grant execute on function public.academia_reserve(uuid, text, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.academia_sync(uuid, bigint, text, jsonb) to anon, authenticated;
grant execute on function public.aca_open(uuid) to anon, authenticated;
grant execute on function public.biz_feature(uuid, text) to anon, authenticated;


-- ===== 20261209160000_academia_avisos.sql =====
-- Aviso al dueño (Novedades + push) cuando una alumna se inscribe o manda el comprobante de un curso.
create or replace function public.aca_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_slug text;
begin
  if new.status not in ('reservado', 'pendiente') then return new; end if;
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then return new; end if;
  select slug into v_slug from public.businesses where id = new.business_id;
  perform public.biz_event(new.business_id, 'academia', '🎓',
    case when new.status = 'pendiente' then 'Pago de curso por verificar' else 'Nueva inscripción a un curso' end,
    coalesce(new.name, '') || ' · ' || coalesce(new.data -> 's' ->> 'ord', ''),
    '/' || v_slug || '/academia#/panel', 'aca:' || new.id || ':' || new.status);
  return new;
exception when others then return new;
end $$;
revoke execute on function public.aca_notify() from anon, authenticated, public;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'trg_aca_notify') then
    create trigger trg_aca_notify after insert or update of status on public.academia_students
      for each row execute function public.aca_notify();
  end if;
end $$;


-- ===== 20261209170000_academia_mp.sql =====
-- Mercado Pago automático para cursos: la alumna paga con el MP de la tienda y entra al campus sola.
-- El monto lo calcula la base con los precios y cupones que cargó el dueño (nunca el navegador).

-- Monto a cobrar ahora para una inscripción (seña, total, cuota o saldo). null = no hay nada para cobrar.
create or replace function public.aca_due(p_student bigint)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare r public.academia_students; st jsonb; c jsonb; s jsonb; price numeric; pct numeric := 0; gift numeric := 0;
  total numeric; pc numeric; n int; paid numeric; paidn int;
begin
  select * into r from public.academia_students where id = p_student;
  if not found then return null; end if;
  select val into st from public.academia_cfg where business_id = r.business_id and key = 'state';
  select x into c from jsonb_array_elements(coalesce(st -> 'courses', '[]'::jsonb)) x where x ->> 'id' = r.course_id limit 1;
  if c is null then return null; end if;
  s := coalesce(r.data -> 's', '{}'::jsonb);
  price := coalesce((c ->> 'price')::numeric, 0);
  select coalesce(max((k ->> 'val')::numeric) filter (where k ->> 'type' = 'pct'), 0),
         coalesce(sum((k ->> 'val')::numeric) filter (where k ->> 'type' = 'gift'), 0)
    into pct, gift
    from jsonb_array_elements(coalesce(st -> 'codes', '[]'::jsonb)) k
   where upper(k ->> 'code') in (select upper(v) from jsonb_array_elements_text(coalesce(s -> 'codes', '[]'::jsonb)) v);
  total := greatest(round(price * (1 - least(pct, 100) / 100)) - gift, 0);
  pc := coalesce(nullif((c ->> 'sen')::numeric, 0), (st -> 'pay' ->> 'senia')::numeric, 30);
  n := greatest(coalesce((c ->> 'cuotas')::int, 1), 1);
  paid := coalesce((s ->> 'paid')::numeric, 0);
  paidn := coalesce((s ->> 'paidN')::int, 0);
  if r.status in ('reservado', 'pendiente') then
    if s ->> 'mode' = 'senia' then return round(total * pc / 100); end if;
    if s ->> 'mode' = 'cuotas' then return ceil(total / n); end if;
    return total;
  end if;
  if r.status = 'senia' then return greatest(total - paid, 0); end if;
  if r.status = 'pagado' and s ->> 'mode' = 'cuotas' and paidn < n then return ceil(total / n); end if;
  return null;
end $$;

-- Pago aprobado por Mercado Pago (lo llama la función mats-mp con la clave de servicio).
-- Hace lo mismo que «Aceptar» en el panel de la academia y deja lista la clave temporal para mostrarla a la alumna.
create or replace function public.aca_mp_paid(p_student bigint, p_payment text, p_amount numeric)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare r public.academia_students; s jsonb; st jsonb; due numeric; v_uid uuid; v_pass text; meses int; n int; now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
  total numeric; paid numeric; paidn int;
begin
  select * into r from public.academia_students where id = p_student for update;
  if not found then return 'no_existe'; end if;
  s := coalesce(r.data -> 's', '{}'::jsonb);
  if (r.data -> 'mp_ids') ? p_payment then return 'repetido'; end if;
  due := public.aca_due(p_student);
  if due is null then return 'nada_que_cobrar'; end if;
  if p_amount + 1 < due then return 'monto_bajo'; end if;
  select val into st from public.academia_cfg where business_id = r.business_id and key = 'state';
  meses := coalesce((st -> 'pay' ->> 'meses')::int, 12);
  total := coalesce((s ->> 'total')::numeric, due);
  paid := coalesce((s ->> 'paid')::numeric, 0) + p_amount;
  paidn := coalesce((s ->> 'paidN')::int, 0);
  n := greatest(coalesce((s ->> 'cuotas')::int, 1), 1);
  s := s || jsonb_build_object('pay', 'Mercado Pago', 'mp', true, 'at', now_ms, 'comp', '');
  if r.status in ('reservado', 'pendiente') and s ->> 'mode' = 'senia' and due < total then
    -- Seña: lugar reservado, el acceso se habilita al completar el saldo (igual que Luciana).
    s := s || jsonb_build_object('st', 'senia', 'paid', paid);
    update public.academia_students set status = 'senia', data = jsonb_set(jsonb_set(data, '{s}', s), '{mp_ids}', coalesce(data -> 'mp_ids', '[]'::jsonb) || to_jsonb(p_payment)) where id = p_student;
    return 'senia';
  end if;
  if s ->> 'mode' = 'cuotas' then
    paidn := paidn + 1;
    s := s || jsonb_build_object('paidN', paidn, 'due', case when paidn < n then now_ms + 30::bigint * 86400000 else 0 end);
  end if;
  s := s || jsonb_build_object('st', 'pagado', 'paid', least(paid, total), 'fase', 'inicial');
  if r.status <> 'pagado' then s := s || jsonb_build_object('exp', now_ms + meses::bigint * 30 * 86400000); end if;
  -- Usuario de la alumna (o el que ya tiene con ese email).
  if r.user_id is null then
    select id into v_uid from auth.users where lower(email) = lower(r.email) limit 1;
    if v_uid is null then
      v_pass := upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
      v_uid := gen_random_uuid();
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
      values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', lower(r.email), crypt(v_pass, gen_salt('bf')), now(),
        '{"provider": "email", "providers": ["email"]}'::jsonb, '{"must_change": true}'::jsonb, now(), now(), '', '', '', '');
      insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
      values (gen_random_uuid(), v_uid, jsonb_build_object('sub', v_uid::text, 'email', lower(r.email), 'email_verified', true), 'email', v_uid::text, now(), now(), now());
    end if;
  else
    v_uid := r.user_id;
  end if;
  update public.academia_students
     set status = 'pagado', user_id = v_uid,
         data = jsonb_set(jsonb_set(jsonb_set(data, '{s}', s), '{mp_ids}', coalesce(data -> 'mp_ids', '[]'::jsonb) || to_jsonb(p_payment)),
                          '{cred}', jsonb_build_object('login', lower(r.email), 'pass', v_pass))
   where id = p_student;
  return 'ok';
end $$;

-- La alumna vuelve de Mercado Pago: ve su estado y, una sola vez, su clave temporal.
create or replace function public.aca_cred(p_business uuid, p_id bigint, p_email text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.academia_students; c jsonb;
begin
  select * into r from public.academia_students where id = p_id and business_id = p_business for update;
  if not found or lower(r.email) <> lower(trim(coalesce(p_email, ''))) then return null; end if;
  c := r.data -> 'cred';
  if c is not null then update public.academia_students set data = data - 'cred' where id = p_id; end if;
  return jsonb_build_object('status', r.status, 'login', coalesce(c ->> 'login', r.email), 'pass', c ->> 'pass', 's', r.data -> 's');
end $$;

revoke all on function public.aca_mp_paid(bigint, text, numeric) from public, anon, authenticated;
grant execute on function public.aca_mp_paid(bigint, text, numeric) to service_role;
revoke all on function public.aca_due(bigint) from public, anon, authenticated;
grant execute on function public.aca_due(bigint) to service_role;
grant execute on function public.aca_cred(uuid, bigint, text) to anon, authenticated;
-- Mails de la academia: comprobante de cada pago (seña, cuota, saldo o total) y accesos al campus.
-- Cada pago o alta deja un renglón en academia_mail y avisa a la función mats-aca-mail, que junta
-- lo de esa inscripción y manda UN solo mail con la marca de la tienda (Brevo de Multi Mats).

create table if not exists public.academia_mail (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  student_id bigint not null references public.academia_students(id) on delete cascade,
  kind text not null,
  label text,
  amount numeric,
  pass text,
  ref text unique,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.academia_mail enable row level security;
create index if not exists academia_mail_pending on public.academia_mail (student_id) where sent_at is null;

-- ¿El curso tiene prendida esta opción? (p. ej. 'accs' = con la seña ya entra al campus)
create or replace function public.aca_course_flag(p_business uuid, p_course text, p_key text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (x ->> p_key)::boolean from public.academia_cfg c, jsonb_array_elements(coalesce(c.val -> 'courses', '[]'::jsonb)) x
     where c.business_id = p_business and c.key = 'state' and x ->> 'id' = p_course limit 1), false)
$$;

create or replace function public.aca_mail_queue(p_student bigint, p_kind text, p_label text, p_amount numeric, p_pass text, p_ref text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v bigint; b uuid; c record;
begin
  select business_id into b from public.academia_students where id = p_student;
  if b is null then return; end if;
  insert into public.academia_mail (business_id, student_id, kind, label, amount, pass, ref)
  values (b, p_student, p_kind, p_label, p_amount, p_pass, p_ref)
  on conflict (ref) do update set pass = coalesce(excluded.pass, public.academia_mail.pass)
    where public.academia_mail.sent_at is null
  returning id into v;
  if v is null then return; end if;
  select * into c from public.push_cfg where id = 1;
  if found then
    perform net.http_post(url := replace(c.url, '/mats-push', '/mats-aca-mail'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
      body := jsonb_build_object('student', p_student), timeout_milliseconds := 20000);
  end if;
exception when others then null;
end $$;

-- Usuario del alumno (lo crea con clave temporal o usa el que ya tiene ese email).
create or replace function public.aca_user_for(p_student bigint, p_cred boolean default true)
returns table (uid uuid, pass text) language plpgsql security definer set search_path = public, extensions as $$
declare r public.academia_students; v_uid uuid; v_pass text;
begin
  select * into r from public.academia_students where id = p_student;
  if not found then return; end if;
  v_uid := r.user_id;
  if v_uid is null then
    select id into v_uid from auth.users where lower(email) = lower(r.email) limit 1;
  end if;
  if v_uid is null then
    v_pass := upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
    v_uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', lower(r.email), crypt(v_pass, gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb, '{"must_change": true}'::jsonb, now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, jsonb_build_object('sub', v_uid::text, 'email', lower(r.email), 'email_verified', true), 'email', v_uid::text, now(), now(), now());
  end if;
  update public.academia_students set user_id = v_uid where id = p_student and user_id is distinct from v_uid;
  if p_cred then
    if v_pass is not null then
      update public.academia_students set data = jsonb_set(data, '{cred}', jsonb_build_object('login', lower(r.email), 'pass', v_pass)) where id = p_student;
    end if;
    perform public.aca_mail_queue(p_student, 'acceso', null, null, v_pass, 'acc:' || p_student || ':' || v_uid::text);
  end if;
  uid := v_uid; pass := v_pass; return next;
end $$;

-- Cada pago que entra (por Mercado Pago o aprobado por el dueño) deja su comprobante.
create or replace function public.aca_pay_mail()
returns trigger language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb; op numeric; np numeric; amt numeric; lbl text; os text; pn int; cu int;
begin
  if new.status not in ('senia', 'pagado') then return new; end if;
  o := case when tg_op = 'UPDATE' then coalesce(old.data -> 's', '{}'::jsonb) else '{}'::jsonb end;
  n := coalesce(new.data -> 's', '{}'::jsonb);
  os := case when tg_op = 'UPDATE' then old.status else '' end;
  op := coalesce((o ->> 'paid')::numeric, 0);
  np := coalesce((n ->> 'paid')::numeric, 0);
  pn := coalesce((n ->> 'paidN')::int, 0);
  cu := greatest(coalesce((n ->> 'cuotas')::int, 1), 1);
  if not (np > op or os is distinct from new.status or pn > coalesce((o ->> 'paidN')::int, 0)) then return new; end if;
  amt := case when np > op then np - op else coalesce((n ->> 'amt')::numeric, np, 0) end;
  lbl := case
    when new.status = 'senia' then 'Seña'
    when n ->> 'mode' = 'cuotas' and cu > 1 then 'Cuota ' || greatest(pn, 1) || ' de ' || cu
    when os = 'senia' then 'Saldo'
    when coalesce((n ->> 'total')::numeric, 0) = 0 and coalesce(n ->> 'pack', '') = 'true' then 'Inscripción'
    else 'Pago total' end;
  perform public.aca_mail_queue(new.id, 'pago', lbl, amt, null,
    'pay:' || new.id || ':' || new.status || ':' || np || ':' || pn);
  return new;
exception when others then return new;
end $$;

do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'aca_pay_mail') then
    create trigger aca_pay_mail after insert or update of status, data on public.academia_students
      for each row execute function public.aca_pay_mail();
  end if;
end $$;

create or replace function public.academia_grant(p_student bigint)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r public.academia_students; v_uid uuid; v_pass text; v_existing boolean := false;
begin
  select * into r from public.academia_students where id = p_student;
  if not found then return jsonb_build_object('ok', false, 'error', 'No encontrada'); end if;
  if not public.is_owner(r.business_id) then return jsonb_build_object('ok', false, 'error', 'Sin permiso'); end if;
  if coalesce(r.email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'Email inválido'); end if;
  select id into v_uid from auth.users where lower(email) = lower(r.email) limit 1;
  if v_uid is null then
    v_pass := upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
    v_uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', lower(r.email),
      crypt(v_pass, gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb, '{"must_change": true}'::jsonb, now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, jsonb_build_object('sub', v_uid::text, 'email', lower(r.email), 'email_verified', true),
      'email', v_uid::text, now(), now(), now());
  else
    v_existing := true;
  end if;
  update public.academia_students set user_id = v_uid where id = p_student;
  perform public.aca_mail_queue(p_student, 'acceso', null, null, v_pass, 'acc:'||p_student||':'||coalesce(v_uid::text,''));
  return jsonb_build_object('ok', true, 'existing', v_existing, 'password', v_pass, 'login', lower(r.email));
end $$;

create or replace function public.aca_mp_paid(p_student bigint, p_payment text, p_amount numeric)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare r public.academia_students; s jsonb; st jsonb; due numeric; v_uid uuid; v_pass text; meses int; n int; now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
  total numeric; paid numeric; paidn int;
begin
  select * into r from public.academia_students where id = p_student for update;
  if not found then return 'no_existe'; end if;
  s := coalesce(r.data -> 's', '{}'::jsonb);
  if (r.data -> 'mp_ids') ? p_payment then return 'repetido'; end if;
  due := public.aca_due(p_student);
  if due is null then return 'nada_que_cobrar'; end if;
  if p_amount + 1 < due then return 'monto_bajo'; end if;
  select val into st from public.academia_cfg where business_id = r.business_id and key = 'state';
  meses := coalesce((st -> 'pay' ->> 'meses')::int, 12);
  total := coalesce((s ->> 'total')::numeric, due);
  paid := coalesce((s ->> 'paid')::numeric, 0) + p_amount;
  paidn := coalesce((s ->> 'paidN')::int, 0);
  n := greatest(coalesce((s ->> 'cuotas')::int, 1), 1);
  s := s || jsonb_build_object('pay', 'Mercado Pago', 'mp', true, 'at', now_ms, 'comp', '');
  if r.status in ('reservado', 'pendiente') and s ->> 'mode' = 'senia' and due < total then
    -- Seña: lugar reservado, el acceso se habilita al completar el saldo (igual que Luciana).
    s := s || jsonb_build_object('st', 'senia', 'paid', paid);
    update public.academia_students set status = 'senia', data = jsonb_set(jsonb_set(data, '{s}', s), '{mp_ids}', coalesce(data -> 'mp_ids', '[]'::jsonb) || to_jsonb(p_payment)) where id = p_student;
    -- Si el dueño eligió que con la seña ya se entra al campus, se crea el usuario ahora.
    if public.aca_course_flag(r.business_id, r.course_id, 'accs') then
      perform public.aca_user_for(p_student, true);
    end if;
    return 'senia';
  end if;
  if s ->> 'mode' = 'cuotas' then
    paidn := paidn + 1;
    s := s || jsonb_build_object('paidN', paidn, 'due', case when paidn < n then now_ms + 30::bigint * 86400000 else 0 end);
  end if;
  s := s || jsonb_build_object('st', 'pagado', 'paid', least(paid, total), 'fase', 'inicial');
  if r.status <> 'pagado' then s := s || jsonb_build_object('exp', now_ms + meses::bigint * 30 * 86400000); end if;
  select u.uid, u.pass into v_uid, v_pass from public.aca_user_for(p_student, false) u;
  update public.academia_students
     set status = 'pagado', user_id = v_uid,
         data = jsonb_set(jsonb_set(jsonb_set(data, '{s}', s), '{mp_ids}', coalesce(data -> 'mp_ids', '[]'::jsonb) || to_jsonb(p_payment)),
                          '{cred}', jsonb_build_object('login', lower(r.email), 'pass', v_pass))
   where id = p_student;
  perform public.aca_mail_queue(p_student, 'acceso', null, null, v_pass, 'acc:'||p_student||':'||v_uid::text);
  return 'ok';
end $$;

-- El mail sale una vez: la función toma lo pendiente de esa inscripción y borra la clave guardada.
create or replace function public.aca_mail_take(p_student bigint)
returns setof public.academia_mail language plpgsql security definer set search_path = public as $$
declare ids bigint[];
begin
  select array_agg(id) into ids from (select id from public.academia_mail
    where student_id = p_student and sent_at is null order by id for update skip locked) x;
  if ids is null then return; end if;
  return query select * from public.academia_mail where id = any(ids) order by id;
  update public.academia_mail set sent_at = now(), pass = null where id = any(ids);
end $$;

revoke all on function public.aca_mail_take(bigint) from public, anon, authenticated;
grant execute on function public.aca_mail_take(bigint) to service_role;
revoke all on function public.aca_mail_queue(bigint, text, text, numeric, text, text) from public, anon, authenticated;
revoke all on function public.aca_user_for(bigint, boolean) from public, anon, authenticated;
revoke all on function public.aca_course_flag(uuid, text, text) from public, anon, authenticated;
revoke all on function public.aca_mp_paid(bigint, text, numeric) from public, anon, authenticated;
grant execute on function public.aca_mp_paid(bigint, text, numeric) to service_role;
-- Alta manual de alumnos desde el panel de la academia (sin pago) y nueva clave.
-- El dueño crea el acceso con usuario o email y una clave (o la genera), y lo manda por WhatsApp.
-- Por seguridad, solo puede cambiar la clave de cuentas que son únicamente alumnos de SU academia.

create or replace function public.academia_set_pass(p_student bigint, p_pass text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r public.academia_students; v_uid uuid; v_pass text; v_safe boolean;
begin
  select * into r from public.academia_students where id = p_student;
  if not found then return jsonb_build_object('ok', false, 'error', 'No encontrado'); end if;
  if not public.is_owner(r.business_id) then return jsonb_build_object('ok', false, 'error', 'Sin permiso'); end if;
  if coalesce(r.email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'Usuario o email inválido'); end if;
  v_pass := nullif(trim(coalesce(p_pass, '')), '');
  if v_pass is not null and length(v_pass) < 6 then return jsonb_build_object('ok', false, 'error', 'La clave necesita al menos 6 caracteres'); end if;
  if v_pass is null then
    v_pass := upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
  end if;
  select id into v_uid from auth.users where lower(email) = lower(r.email) limit 1;
  if v_uid is null then
    v_uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', lower(r.email), crypt(v_pass, gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb, '{"must_change": true}'::jsonb, now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, jsonb_build_object('sub', v_uid::text, 'email', lower(r.email), 'email_verified', true), 'email', v_uid::text, now(), now(), now());
  else
    v_safe := not exists (select 1 from public.business_members where user_id = v_uid)
          and not exists (select 1 from public.platform_admins where user_id = v_uid)
          and not exists (select 1 from public.academia_students where (user_id = v_uid or lower(email) = lower(r.email)) and business_id <> r.business_id);
    if not v_safe then
      update public.academia_students set user_id = v_uid where id = p_student;
      return jsonb_build_object('ok', true, 'existing', true, 'password', null, 'login', lower(r.email));
    end if;
    update auth.users set encrypted_password = crypt(v_pass, gen_salt('bf')),
      raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"must_change": true}'::jsonb, updated_at = now()
     where id = v_uid;
  end if;
  update public.academia_students set user_id = v_uid where id = p_student;
  perform public.aca_mail_queue(p_student, 'acceso', null, null, v_pass, 'acc:' || p_student || ':' || v_uid::text || ':' || extract(epoch from clock_timestamp())::bigint);
  return jsonb_build_object('ok', true, 'existing', false, 'password', v_pass, 'login', lower(r.email));
end $$;

revoke all on function public.academia_set_pass(bigint, text) from public, anon;
grant execute on function public.academia_set_pass(bigint, text) to authenticated;

-- Alumnos cargados a mano (free): no llevan comprobante de pago, solo el mail de acceso.
create or replace function public.aca_pay_mail()
returns trigger language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb; op numeric; np numeric; amt numeric; lbl text; os text; pn int; cu int;
begin
  if new.status not in ('senia', 'pagado') then return new; end if;
  o := case when tg_op = 'UPDATE' then coalesce(old.data -> 's', '{}'::jsonb) else '{}'::jsonb end;
  n := coalesce(new.data -> 's', '{}'::jsonb);
  os := case when tg_op = 'UPDATE' then old.status else '' end;
  op := coalesce((o ->> 'paid')::numeric, 0);
  np := coalesce((n ->> 'paid')::numeric, 0);
  pn := coalesce((n ->> 'paidN')::int, 0);
  cu := greatest(coalesce((n ->> 'cuotas')::int, 1), 1);
  if not (np > op or os is distinct from new.status or pn > coalesce((o ->> 'paidN')::int, 0)) then return new; end if;
  if coalesce(n ->> 'free', '') = 'true' and np = 0 then return new; end if;
  amt := case when np > op then np - op else coalesce((n ->> 'amt')::numeric, np, 0) end;
  lbl := case
    when new.status = 'senia' then 'Seña'
    when n ->> 'mode' = 'cuotas' and cu > 1 then 'Cuota ' || greatest(pn, 1) || ' de ' || cu
    when os = 'senia' then 'Saldo'
    when coalesce((n ->> 'total')::numeric, 0) = 0 and coalesce(n ->> 'pack', '') = 'true' then 'Inscripción'
    else 'Pago total' end;
  perform public.aca_mail_queue(new.id, 'pago', lbl, amt, null,
    'pay:' || new.id || ':' || new.status || ':' || np || ':' || pn);
  if new.status = 'senia' and new.user_id is null and public.aca_course_flag(new.business_id, new.course_id, 'accs') then
    perform public.aca_user_for(new.id, true);
  end if;
  return new;
exception when others then return new;
end $$;

-- 20261209200000_academia_seguridad.sql
-- Seguridad del campus: el contenido de las clases (videos, materiales, descripciones) ya no viaja
-- en la configuración pública. Vive en academia_lessons y solo lo entrega aca_lessons() a quien tiene
-- acceso vigente (pagado o seña con acceso, sin pausa, sin vencer, no expulsado) o al equipo de la tienda.
-- Además avisa al dueño (Novedades + push) la primera vez que cada alumno entra al campus.

create table if not exists public.academia_lessons (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  val jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.academia_lessons enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'academia_lessons' and policyname = 'aca_lessons_team_read') then
    create policy aca_lessons_team_read on public.academia_lessons for select using (public.is_member(business_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'academia_lessons' and policyname = 'aca_lessons_owner_ins') then
    create policy aca_lessons_owner_ins on public.academia_lessons for insert with check (public.is_owner(business_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'academia_lessons' and policyname = 'aca_lessons_owner_upd') then
    create policy aca_lessons_owner_upd on public.academia_lessons for update using (public.is_owner(business_id)) with check (public.is_owner(business_id));
  end if;
end $$;

alter table public.academia_lessons add column if not exists comu jsonb not null default '{}'::jsonb;

-- Devuelve {lessons, comu}: clases y link de comunidad solo de los cursos con acceso vigente.
create or replace function public.aca_lessons(p_business uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_all jsonb; v_comu jsonb; v_uid uuid := auth.uid(); v_ok text[]; now_ms bigint := (extract(epoch from now()) * 1000)::bigint; r record; v_slug text; v_ct text;
begin
  select val, comu into v_all, v_comu from public.academia_lessons where business_id = p_business;
  if v_all is null then
    select coalesce(val -> 'lessons', '[]'::jsonb) into v_all from public.academia_cfg where business_id = p_business and key = 'state';
  end if;
  v_all := coalesce(v_all, '[]'::jsonb); v_comu := coalesce(v_comu, '{}'::jsonb);
  if public.is_member(p_business) then return jsonb_build_object('lessons', v_all, 'comu', v_comu); end if;
  if v_uid is null or not public.aca_open(p_business) then return jsonb_build_object('lessons', '[]'::jsonb, 'comu', '{}'::jsonb); end if;
  select slug into v_slug from public.businesses where id = p_business;
  for r in
    select st.id, st.name, st.course_id, st.data from public.academia_students st
     where st.business_id = p_business and st.user_id = v_uid
       and (st.status = 'pagado' or (st.status = 'senia' and public.aca_course_flag(p_business, st.course_id, 'accs')))
       and coalesce((st.data -> 's' ->> 'paused')::boolean, false) = false
       and (coalesce(nullif(st.data -> 's' ->> 'exp', '')::numeric, 0) = 0 or (st.data -> 's' ->> 'exp')::numeric > now_ms)
  loop
    v_ok := array_append(v_ok, r.course_id);
    if r.data ->> 'in_at' is null then
      update public.academia_students set data = data || jsonb_build_object('in_at', now()) where id = r.id;
      select x ->> 't' into v_ct from public.academia_cfg c, jsonb_array_elements(coalesce(c.val -> 'courses', '[]'::jsonb)) x
       where c.business_id = p_business and c.key = 'state' and x ->> 'id' = r.course_id limit 1;
      perform public.biz_event(p_business, 'academia', '🎓', 'Nuevo alumno en el campus',
        coalesce(r.name, 'Un alumno') || ' entró por primera vez' || coalesce(' a «' || v_ct || '»', ''),
        '/' || v_slug || '/academia#/panel', 'aca-in:' || r.id);
    end if;
  end loop;
  if v_ok is null then return jsonb_build_object('lessons', '[]'::jsonb, 'comu', '{}'::jsonb); end if;
  return jsonb_build_object(
    'lessons', coalesce((select jsonb_agg(l) from jsonb_array_elements(v_all) l where l ->> 'cid' = any(v_ok)), '[]'::jsonb),
    'comu', coalesce((select jsonb_object_agg(k, v) from jsonb_each(v_comu) e(k, v) where k = any(v_ok)), '{}'::jsonb));
end $$;
revoke all on function public.aca_lessons(uuid) from public, anon;
grant execute on function public.aca_lessons(uuid) to authenticated;

-- Pasar el contenido actual a la tabla protegida y dejar en la configuración pública solo el índice.
insert into public.academia_lessons (business_id, val)
select business_id, coalesce(val -> 'lessons', '[]'::jsonb) from public.academia_cfg
 where key = 'state' and jsonb_typeof(val -> 'lessons') = 'array'
on conflict (business_id) do update set val = excluded.val, updated_at = now();
update public.academia_cfg c
   set val = jsonb_set(c.val, '{lessons}', coalesce((select jsonb_agg(jsonb_build_object('id', l -> 'id', 'cid', l -> 'cid', 'mod', l -> 'mod', 't', l -> 't', 'type', l -> 'type'))
                                                     from jsonb_array_elements(c.val -> 'lessons') l), '[]'::jsonb))
 where c.key = 'state' and jsonb_typeof(c.val -> 'lessons') = 'array'
   and exists (select 1 from public.academia_lessons al where al.business_id = c.business_id);
