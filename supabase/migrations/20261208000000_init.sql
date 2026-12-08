-- Esquema inicial de Mats-multi: servicios, turnos, carrito, checkout y post compra.
-- SUPUESTOS marcados con "SUPUESTO:" — revisar antes de aplicar en producción.

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------------
-- Perfiles (1:1 con auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  phone       text,
  -- SUPUESTO: dos roles alcanzan para empezar (cliente y administrador del negocio).
  role        text not null default 'customer' check (role in ('customer', 'admin')),
  created_at  timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Catálogo: servicios
-- SUPUESTO: un solo negocio (no marketplace multi-tienda). Si "multi" significa
-- varios negocios, agregar tabla businesses y business_id en todas las tablas.
-- ---------------------------------------------------------------------------
create table public.services (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  description       text,
  duration_minutes  int  not null check (duration_minutes > 0),
  price_cents       int  not null check (price_cents >= 0),
  -- SUPUESTO: pesos argentinos por defecto.
  currency          text not null default 'ARS',
  active            boolean not null default true,
  created_at        timestamptz not null default now()
);

-- SUPUESTO: los turnos se dan con un profesional/recurso (peluquero, consultorio, etc.).
create table public.staff (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.staff_services (
  staff_id    uuid not null references public.staff (id) on delete cascade,
  service_id  uuid not null references public.services (id) on delete cascade,
  primary key (staff_id, service_id)
);

-- Horario semanal de atención por profesional (0 = domingo).
create table public.availability_rules (
  id          uuid primary key default gen_random_uuid(),
  staff_id    uuid not null references public.staff (id) on delete cascade,
  weekday     smallint not null check (weekday between 0 and 6),
  start_time  time not null,
  end_time    time not null check (end_time > start_time)
);

-- ---------------------------------------------------------------------------
-- Pedidos (checkout)
-- ---------------------------------------------------------------------------
create table public.orders (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete restrict,
  status        text not null default 'pending'
                check (status in ('pending', 'paid', 'cancelled', 'refunded')),
  total_cents   int  not null default 0 check (total_cents >= 0),
  currency      text not null default 'ARS',
  -- SUPUESTO: proveedor de pagos a definir (Mercado Pago es lo más probable en AR).
  payment_provider    text,
  payment_reference   text,
  paid_at       timestamptz,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Turnos
-- Un turno nace "held" (reservado en el carrito), pasa a "confirmed" al pagar.
-- ---------------------------------------------------------------------------
create table public.bookings (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  service_id  uuid not null references public.services (id),
  staff_id    uuid not null references public.staff (id),
  order_id    uuid references public.orders (id) on delete set null,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null check (ends_at > starts_at),
  status      text not null default 'held'
              check (status in ('held', 'confirmed', 'cancelled', 'completed', 'no_show')),
  -- SUPUESTO: un turno en el carrito se guarda 15 min antes de liberarse.
  hold_expires_at timestamptz default (now() + interval '15 minutes'),
  created_at  timestamptz not null default now(),
  -- Evita turnos superpuestos para el mismo profesional.
  constraint bookings_no_overlap exclude using gist (
    staff_id with =,
    tstzrange(starts_at, ends_at) with &&
  ) where (status in ('held', 'confirmed'))
);

-- ---------------------------------------------------------------------------
-- Carrito
-- SUPUESTO: carrito solo para usuarios logueados (sin carrito anónimo por ahora).
-- ---------------------------------------------------------------------------
create table public.carts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique references auth.users (id) on delete cascade,
  updated_at  timestamptz not null default now()
);

create table public.cart_items (
  id          uuid primary key default gen_random_uuid(),
  cart_id     uuid not null references public.carts (id) on delete cascade,
  service_id  uuid not null references public.services (id),
  booking_id  uuid references public.bookings (id) on delete cascade,
  quantity    int  not null default 1 check (quantity > 0),
  created_at  timestamptz not null default now()
);

create table public.order_items (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid not null references public.orders (id) on delete cascade,
  service_id        uuid not null references public.services (id),
  booking_id        uuid references public.bookings (id) on delete set null,
  -- Precio copiado al momento de la compra.
  unit_price_cents  int  not null check (unit_price_cents >= 0),
  quantity          int  not null default 1 check (quantity > 0)
);

-- ---------------------------------------------------------------------------
-- Post compra: reseñas
-- SUPUESTO: post compra = reseña + recordatorios. Recordatorios quedan para después.
-- ---------------------------------------------------------------------------
create table public.reviews (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null unique references public.bookings (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  rating      smallint not null check (rating between 1 and 5),
  comment     text,
  created_at  timestamptz not null default now()
);

create index on public.bookings (user_id);
create index on public.bookings (staff_id, starts_at);
create index on public.cart_items (cart_id);
create index on public.orders (user_id);
create index on public.order_items (order_id);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles           enable row level security;
alter table public.services           enable row level security;
alter table public.staff              enable row level security;
alter table public.staff_services     enable row level security;
alter table public.availability_rules enable row level security;
alter table public.bookings           enable row level security;
alter table public.carts              enable row level security;
alter table public.cart_items         enable row level security;
alter table public.orders             enable row level security;
alter table public.order_items        enable row level security;
alter table public.reviews            enable row level security;

-- Perfil propio
create policy "perfil: leer propio" on public.profiles
  for select using (id = (select auth.uid()) or (select public.is_admin()));
create policy "perfil: editar propio" on public.profiles
  for update using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and role = (select p.role from public.profiles p where p.id = (select auth.uid())));

-- Catálogo: lectura pública, escritura admin
create policy "servicios: lectura pública" on public.services
  for select using (active or (select public.is_admin()));
create policy "servicios: admin" on public.services
  for all using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "staff: lectura pública" on public.staff
  for select using (active or (select public.is_admin()));
create policy "staff: admin" on public.staff
  for all using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "staff_services: lectura pública" on public.staff_services
  for select using (true);
create policy "staff_services: admin" on public.staff_services
  for all using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "disponibilidad: lectura pública" on public.availability_rules
  for select using (true);
create policy "disponibilidad: admin" on public.availability_rules
  for all using ((select public.is_admin())) with check ((select public.is_admin()));

-- Turnos: el cliente ve y crea los suyos (solo en estado held); el admin todo.
create policy "turnos: leer propios" on public.bookings
  for select using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "turnos: reservar" on public.bookings
  for insert with check (user_id = (select auth.uid()) and status = 'held' and order_id is null);
create policy "turnos: admin" on public.bookings
  for all using ((select public.is_admin())) with check ((select public.is_admin()));

-- Carrito: solo el dueño
create policy "carrito: dueño" on public.carts
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "items carrito: dueño" on public.cart_items
  for all using (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())))
  with check (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())));

-- Pedidos: solo lectura para el cliente. Se crean/actualizan desde el servidor
-- (service role / función de checkout) para que no se puedan falsificar precios.
create policy "pedidos: leer propios" on public.orders
  for select using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "items pedido: leer propios" on public.order_items
  for select using (exists (select 1 from public.orders o where o.id = order_id
    and (o.user_id = (select auth.uid()) or (select public.is_admin()))));

-- Reseñas: lectura pública, el cliente reseña solo turnos propios completados.
create policy "reseñas: lectura pública" on public.reviews
  for select using (true);
create policy "reseñas: crear propia" on public.reviews
  for insert with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.bookings b where b.id = booking_id
      and b.user_id = (select auth.uid()) and b.status = 'completed')
  );
