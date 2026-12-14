-- Ronda 20 (Maty, 2026-12-14): avisos de «compras recientes» en la página de ventas.
-- Solo compras REALES de planes (pagos de Mercado Pago y transferencias aprobadas) de los últimos 30 días.
-- Sale lo mínimo: nombre de pila + inicial, plan, monto pagado y fecha. Sin email, teléfono, tienda ni ciudad.
-- Quedan afuera las tiendas de Mats (dueños que son administradores de la plataforma) y las demos.
alter table public.signups add column if not exists toast boolean not null default true;
create or replace function public.recent_sales()
returns jsonb language sql stable security definer set search_path = public as $$
  with pagos as (
    select 'buy'::text as kind, p.business_id, b.tier, p.amount, p.created_at from public.plan_payments p join public.businesses b on b.id = p.business_id
    union all
    select 'buy', t.business_id, t.tier, t.amount, coalesce(t.reviewed_at, t.created_at) from public.abono_transfers t where t.status = 'aprobado'
    union all
    select 'trial', s.business_id, s.tier, 0, s.created_at from public.signups s
     where s.status = 'aprobada' and s.business_id is not null and exists (select 1 from public.businesses b where b.id = s.business_id)
       and not exists (select 1 from auth.users u join public.platform_admins a on a.user_id = u.id where lower(u.email) = lower(s.email))
  ), ok as (
    select x.*, (select s.owner from public.signups s where s.business_id = x.business_id order by s.created_at desc limit 1) as owner
      from pagos x
     where x.created_at > now() - interval '30 days'
       and (x.kind = 'trial' or x.amount > 0)
       and not exists (select 1 from public.signups h where h.business_id = x.business_id and not h.toast)
       and not exists (select 1 from public.business_members m join public.platform_admins a on a.user_id = m.user_id where m.business_id = x.business_id)
       and not exists (select 1 from public.businesses d where d.id = x.business_id and d.slug in ('demo','aura-estetica','fox-barber','clinica-vitalis','lingua-idiomas','bloom-yoga'))
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'k', md5(business_id::text),
           'kind', kind,
           'n', case when coalesce(trim(owner), '') = '' then null
                     else initcap(split_part(trim(owner), ' ', 1))
                          || coalesce(' ' || nullif(upper(left(split_part(trim(owner), ' ', 2), 1)), '') || '.', '') end,
           'tier', coalesce(tier, 'pro'),
           'amount', amount,
           'at', created_at) order by created_at desc), '[]'::jsonb)
    from (select * from ok order by created_at desc limit 20) z;
$$;
revoke all on function public.recent_sales() from public;
grant execute on function public.recent_sales() to anon, authenticated;

-- Promo emergente de la página de ventas (Panel maestro → Configuración). Solo sale si está prendida.
alter table public.platform_cfg add column if not exists sales_promo jsonb not null default '{}'::jsonb;
create or replace function public.sales_promo() returns jsonb language sql stable security definer set search_path = public as $$
  select case when coalesce((sales_promo->>'on')::boolean, false) then sales_promo - 'on' else null end from public.platform_cfg where id = 1;
$$;
revoke all on function public.sales_promo() from public;
grant execute on function public.sales_promo() to anon, authenticated;

