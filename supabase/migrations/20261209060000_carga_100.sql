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
