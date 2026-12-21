-- CORRER AL PUBLICAR (junto con el código de la ronda 21). Pegar entero en el SQL Editor de Supabase.
-- Ronda 21 (Maty, 2026-12-14): el precio fundador pasa a ser un % de descuento que se aplica al plan que elige cada tienda.
-- Antes era un precio fijo igual para todos los planes (mal: con $30.000 abarataba planes caros y no tocaba los baratos).
-- founder_pct = 0 lo apaga. Lo cargan las primeras founder_slots tiendas que pagan y les queda para siempre.
alter table public.platform_cfg add column if not exists founder_pct int not null default 0 check (founder_pct between 0 and 90);

create or replace function public.abono_price(p_biz uuid)
 returns numeric language sql stable security definer set search_path to 'public' as $function$
  with x as (
    select b.*, c.early_pct, c.founder_pct, c.founder_slots,
      coalesce((c.plan_meta -> coalesce(nullif(b.tier, ''), 'pro') ->> 'price')::numeric, c.price_month) as list,
      coalesce(nullif(c.plan_meta -> coalesce(nullif(b.tier, ''), 'pro') ->> 'pro_price', '')::numeric, 0) * coalesce(b.extra_pros, 0) as extra,
      (c.founder_pct > 0 and (b.founder or (select count(*) from public.businesses f where f.founder) < c.founder_slots)) as is_f
    from public.businesses b, public.platform_cfg c where b.id = p_biz and c.id = 1)
  select case when x.list is null then null
              when x.plan = 'free' and x.buy_at is null and x.early_pct > 0 and x.active_until is not null and x.active_until > now()
              then round(base * (100 - x.early_pct) / 100) + x.extra else base + x.extra end
  from x, lateral (select case when x.is_f then round(x.list * (100 - x.founder_pct) / 100) else x.list end as base) p
$function$;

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
  v_founder := c.founder_pct > 0 and (b.founder or (select count(*) from public.businesses f where f.founder) < c.founder_slots);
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

create or replace function public.abono_quote(p_business uuid)
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select case when public.is_member(p_business) then jsonb_build_object(
    'month', public.abono_price(p_business),
    'year', public.abono_price(p_business) * c.year_months,
    'list', coalesce((c.plan_meta -> coalesce(nullif(b.tier, ''), 'pro') ->> 'price')::numeric, c.price_month),
    'early', c.early_pct, 'months', c.year_months, 'grace', c.grace_days,
    'founder', c.founder_pct > 0 and (b.founder or (select count(*) from public.businesses f where f.founder) < c.founder_slots),
    'fpct', c.founder_pct,
    'days', c.plan_days, 'tier', coalesce(nullif(b.tier, ''), 'pro'), 'plans', c.plan_meta,
    'extra', coalesce(b.extra_pros, 0), 'pros', public.plan_pros(b.tier), 'max_staff', public.biz_max_staff(b.id)) else null end
  from public.platform_cfg c, public.businesses b where c.id = 1 and b.id = p_business
$function$;

create or replace function public.mats_offer()
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object('wa', coalesce(support_wa, ''), 'price', price_month, 'trial', trial_days, 'early', early_pct,
                            'grace', grace_days, 'founder', null, 'fpct', founder_pct, 'slots', founder_slots, 'months', year_months,
                            'left', case when founder_pct > 0 then greatest(0, founder_slots - (select count(*) from public.businesses where founder)) else 0 end,
                            'mp', exists (select 1 from public.platform_secrets where id = 1 and mp_token is not null))
  from public.platform_cfg where id = 1
$function$;
