-- Ronda 30: reseñas con estrellas de cada servicio (después del turno) + mail «¿Cómo te fue?».
-- Sin DROP, sin DELETE, sin REVOKE.

alter table public.reviews add column if not exists item_id uuid references public.items (id) on delete set null;
alter table public.bookings add column if not exists rev_mail_at timestamptz;
create index if not exists reviews_item_idx on public.reviews (item_id) where visible;
create index if not exists reviews_business_idx on public.reviews (business_id, created_at desc);

-- El cliente deja su reseña con el link de su turno (token del pedido). Solo después del turno y una vez por turno.
create or replace function public.review_add(p_token text, p_booking uuid, p_rating int, p_comment text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare b record; v_name text; v_full text; v_slug text; v_id uuid;
begin
  select k.id, k.business_id, k.item_id, k.service, k.status, k.starts_at, coalesce(k.customer, o.customer) as cust
    into b
    from public.bookings k join public.orders o on o.id = k.order_id
   where k.id = p_booking and o.access_token = p_token;
  if not found then return jsonb_build_object('ok', false, 'error', 'No encontramos tu turno'); end if;
  if b.status not in ('reservado', 'completado') or b.starts_at > now() then
    return jsonb_build_object('ok', false, 'error', 'Vas a poder opinar después de tu turno');
  end if;
  if exists (select 1 from public.reviews where booking_id = p_booking) then
    return jsonb_build_object('ok', false, 'error', 'Ya dejaste tu opinión de este turno. ¡Gracias!');
  end if;
  p_comment := nullif(left(btrim(coalesce(p_comment, '')), 600), '');
  v_full := btrim(coalesce(b.cust ->> 'n', b.cust ->> 'name', ''));
  v_name := coalesce(nullif(split_part(v_full, ' ', 1), ''), 'Cliente');
  if split_part(v_full, ' ', 2) <> '' then v_name := v_name || ' ' || left(split_part(v_full, ' ', 2), 1) || '.'; end if;
  insert into public.reviews (business_id, booking_id, item_id, name, rating, comment, visible)
  values (b.business_id, p_booking, b.item_id, left(v_name, 60), greatest(1, least(5, coalesce(p_rating, 5))), p_comment, true)
  returning id into v_id;
  select slug into v_slug from public.businesses where id = b.business_id;
  perform public.biz_event(b.business_id, 'resenas', '⭐', 'Nueva reseña',
    v_name || ' le puso ' || greatest(1, least(5, coalesce(p_rating, 5))) || ' estrellas a ' || coalesce(b.service, 'tu servicio'),
    '/' || v_slug || '/admin/resenas', 'rev:' || v_id);
  return jsonb_build_object('ok', true);
exception when others then
  return jsonb_build_object('ok', false, 'error', 'No se pudo guardar. Probá de nuevo.');
end $$;
grant execute on function public.review_add(text, uuid, int, text) to anon, authenticated;

-- Para el mail automático «¿Cómo te fue?»: turnos que terminaron hace 2 a 30 horas, con email y sin reseña.
-- Solo lo llama la función mats-recordar (service_role).
create or replace function public.rev_mail_take(p_limit int default 40)
returns table (booking_id uuid, business_id uuid, token text, email text, name text, service text)
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'solo servicio'; end if;
  return query
  with c as (
    select k.id
      from public.bookings k
      join public.orders o on o.id = k.order_id
      join public.businesses z on z.id = k.business_id
     where k.status in ('reservado', 'completado') and not coalesce(k.noshow, false)
       and k.ends_at between now() - interval '30 hours' and now() - interval '2 hours'
       and k.rev_mail_at is null
       and z.status = 'active'
       and coalesce(z.features ->> 'resenas', 'true') <> 'false'
       and coalesce(coalesce(k.customer, o.customer) ->> 'em', coalesce(k.customer, o.customer) ->> 'email', '') like '%@%'
       and not exists (select 1 from public.reviews r where r.booking_id = k.id)
     order by k.ends_at
     limit greatest(1, least(p_limit, 100))
     for update of k skip locked
  ), u as (
    update public.bookings k set rev_mail_at = now() from c where k.id = c.id returning k.id
  )
  select k.id, k.business_id, o.access_token,
         coalesce(coalesce(k.customer, o.customer) ->> 'em', coalesce(k.customer, o.customer) ->> 'email'),
         coalesce(coalesce(k.customer, o.customer) ->> 'n', coalesce(k.customer, o.customer) ->> 'name'), k.service
    from u join public.bookings k on k.id = u.id join public.orders o on o.id = k.order_id;
end $$;

-- Los turnos viejos no reciben el mail (solo desde hoy).
update public.bookings set rev_mail_at = now() where rev_mail_at is null and ends_at < now() - interval '2 hours';

-- Comisión de cada profesional (% sobre lo que factura). Se ve y se edita en Turnos → Resumen.
alter table public.staff add column if not exists commission numeric not null default 0;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'staff_commission_range') then
    alter table public.staff add constraint staff_commission_range check (commission between 0 and 100);
  end if;
end $$;
