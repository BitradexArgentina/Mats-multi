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
