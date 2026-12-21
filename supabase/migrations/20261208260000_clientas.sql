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
