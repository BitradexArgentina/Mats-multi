-- Ronda 20 (Maty, 2026-12-14): avisos de «compras recientes» en la página de ventas.
-- Solo compras REALES de planes (pagos de Mercado Pago y transferencias aprobadas) de los últimos 30 días.
-- Sale lo mínimo: nombre de pila + inicial, plan, monto pagado y fecha. Sin email, teléfono, tienda ni ciudad.
-- Quedan afuera las tiendas de Mats (dueños que son administradores de la plataforma) y las demos.
create or replace function public.recent_sales()
returns jsonb language sql stable security definer set search_path = public as $$
  with pagos as (
    select p.business_id, b.tier, p.amount, p.created_at from public.plan_payments p join public.businesses b on b.id = p.business_id
    union all
    select t.business_id, t.tier, t.amount, coalesce(t.reviewed_at, t.created_at) from public.abono_transfers t where t.status = 'aprobado'
  ), ok as (
    select x.*, (select s.owner from public.signups s where s.business_id = x.business_id order by s.created_at desc limit 1) as owner
      from pagos x
     where x.created_at > now() - interval '30 days'
       and x.amount > 0
       and not exists (select 1 from public.business_members m join public.platform_admins a on a.user_id = m.user_id where m.business_id = x.business_id)
       and not exists (select 1 from public.businesses d where d.id = x.business_id and d.slug in ('demo','aura-estetica','fox-barber','clinica-vitalis','lingua-idiomas','bloom-yoga'))
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'k', md5(business_id::text),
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
