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
