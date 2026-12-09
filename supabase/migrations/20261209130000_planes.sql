-- Planes armables desde el panel maestro (aplicado con execute_sql el 2026-12-09).
alter table public.platform_cfg add column if not exists plans jsonb not null default '{}'::jsonb;
create or replace function public.plan_defaults() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select plans from public.platform_cfg where id = 1), '{}'::jsonb)
$$;
grant execute on function public.plan_defaults() to anon, authenticated;
create or replace function public.feat_on(biz public.businesses, k text) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(
    (biz.features->>k)::boolean,
    case
      when jsonb_typeof(public.plan_defaults()->biz.plan) = 'array' then (public.plan_defaults()->biz.plan) ? k
      when biz.plan = 'pro' then true
      else k = any (array['turnero','fotos','reagendar','push','diseno'])
    end)
$$;
create or replace function public.platform_set_plans(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  update public.platform_cfg set plans = coalesce(p, '{}'::jsonb), updated_at = now() where id = 1;
end $$;
revoke execute on function public.platform_set_plans(jsonb) from anon, public;
grant execute on function public.platform_set_plans(jsonb) to authenticated;
