-- Ronda 28: puesta en marcha (etapas 2 y 3).
-- Pedido de armado que manda el dueño y bandeja «Armados» del panel maestro. No borra nada.

create table if not exists public.setup_requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  status text not null default 'pedido' check (status in ('pedido', 'armado', 'revisar', 'entregado')),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists setup_requests_biz on public.setup_requests (business_id, created_at desc);
alter table public.setup_requests enable row level security;

do $$ begin
  -- El equipo de la tienda (y Mats) ve sus pedidos.
  if not exists (select 1 from pg_policies where tablename = 'setup_requests' and policyname = 'setup_req_read') then
    create policy setup_req_read on public.setup_requests for select using (public.is_member(business_id));
  end if;
  -- Solo el dueño (o Mats) crea un pedido.
  if not exists (select 1 from pg_policies where tablename = 'setup_requests' and policyname = 'setup_req_new') then
    create policy setup_req_new on public.setup_requests for insert with check (public.is_owner(business_id) and status = 'pedido');
  end if;
  -- El dueño corrige su pedido mientras está «Pedido»; Mats cambia el estado siempre.
  if not exists (select 1 from pg_policies where tablename = 'setup_requests' and policyname = 'setup_req_edit') then
    create policy setup_req_edit on public.setup_requests for update
      using (public.is_platform_admin() or (public.is_owner(business_id) and status = 'pedido'))
      with check (public.is_platform_admin() or (public.is_owner(business_id) and status = 'pedido'));
  end if;
end $$;

grant select, insert, update on public.setup_requests to authenticated;

-- «Configuración incluida» viene prendida en Profesional, Academia y Studio Total (Maty la cambia en Planes).
update public.platform_cfg
   set plan_meta = (
     select jsonb_object_agg(k, case when k in ('pro', 'academia', 'total') then v || '{"setup_inc": true}'::jsonb else v end)
       from jsonb_each(plan_meta) as e(k, v))
 where id = 1 and plan_meta is not null
   and not exists (select 1 from jsonb_each(plan_meta) as e(k, v) where v ? 'setup_inc');
