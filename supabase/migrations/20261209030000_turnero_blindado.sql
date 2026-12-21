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
