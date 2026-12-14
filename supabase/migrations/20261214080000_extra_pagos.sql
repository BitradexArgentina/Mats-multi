-- Profesionales extra: en prueba se pueden usar para probar; con el plan pago, solo los ya pagados.
alter table public.businesses add column if not exists paid_extra int not null default 0;

create or replace function public.biz_max_staff(p_biz uuid)
returns integer language sql stable security definer set search_path to 'public' as $$
  select greatest(coalesce(b.max_staff, 1),
                  public.plan_pros(b.tier) + case when b.plan = 'free' then coalesce(b.extra_pros, 0)
                                                  else least(coalesce(b.extra_pros, 0), coalesce(b.paid_extra, 0)) end)
    from public.businesses b where b.id = p_biz
$$;

create or replace function public.guard_business_platform_fields()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if auth.uid() is not null and not public.is_platform_admin()
     and coalesce(current_setting('mats.internal', true), '') <> '1' and (
       new.plan is distinct from old.plan
    or new.tier is distinct from old.tier
    or new.status is distinct from old.status
    or new.features is distinct from old.features
    or new.slug is distinct from old.slug
    or new.active_until is distinct from old.active_until
    or new.max_items is distinct from old.max_items
    or new.max_staff is distinct from old.max_staff
    or new.max_courses is distinct from old.max_courses
    or new.extra_pros is distinct from old.extra_pros
    or new.paid_extra is distinct from old.paid_extra
    or new.buy_at is distinct from old.buy_at) then
    raise exception 'SOLO_PLATAFORMA';
  end if;
  return new;
end $function$;

create or replace function public.abono_paid(p_biz uuid, p_payment text, p_amount numeric, p_year boolean default false)
returns text language plpgsql security definer set search_path to 'public' as $function$
declare c public.platform_cfg%rowtype; v_min numeric; v_days int; b public.businesses%rowtype; v_founder boolean;
begin
  select * into c from public.platform_cfg where id = 1;
  select * into b from public.businesses where id = p_biz for update;
  if not found or public.abono_price(p_biz) is null then return 'monto_menor'; end if;
  v_min := public.abono_price(p_biz) * (case when p_year then c.year_months else 1 end);
  if p_amount + 0.5 < v_min then return 'monto_menor'; end if;
  v_days := case when p_year then 365 else c.plan_days end;
  v_founder := c.founder_price is not null and (b.founder or (select count(*) from public.businesses f where f.founder) < c.founder_slots);
  begin
    insert into public.plan_payments (business_id, mp_payment, amount, days) values (p_biz, p_payment, p_amount, v_days);
  exception when unique_violation then return 'ya_pagado';
  end;
  perform set_config('mats.internal', '1', true);
  update public.businesses
     set active_until = greatest(now(), coalesce(active_until, now())) + make_interval(days => v_days),
         status = 'active', plan = 'pro', founder = founder or v_founder, paid_extra = coalesce(extra_pros, 0)
   where id = p_biz;
  if b.ref_by is not null and not exists (select 1 from public.plan_payments where business_id = p_biz and ref_paid) then
    update public.businesses set active_until = greatest(now(), coalesce(active_until, now())) + make_interval(days => c.plan_days), status = 'active'
     where id = b.ref_by;
    update public.plan_payments set ref_paid = true where business_id = p_biz and mp_payment = p_payment;
  end if;
  return 'ok';
end $function$;

-- Las tiendas que ya pagaron conservan los extra que tengan hoy.
update public.businesses set paid_extra = coalesce(extra_pros, 0) where plan = 'pro' and paid_extra = 0 and coalesce(extra_pros, 0) > 0;
