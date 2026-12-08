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
