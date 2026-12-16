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
