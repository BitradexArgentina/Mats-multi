-- Pie de página Multi Mats: el WhatsApp de Mats se puede leer sin sesión (solo ese dato).
create or replace function public.mats_contact()
returns text language sql stable security definer set search_path = public as $$
  select coalesce(support_wa, '') from public.platform_cfg where id = 1
$$;
grant execute on function public.mats_contact() to anon, authenticated;
