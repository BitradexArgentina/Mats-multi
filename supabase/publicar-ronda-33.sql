-- Ronda 33 (2026-12-15). Se puede correr más de una vez.

-- 5) Avisos push sin repetidos: cada suscripción guarda de qué dirección es (las de direcciones viejas no se usan).
alter table public.push_subs add column if not exists origin text;

create or replace function public.save_push_sub2(p_endpoint text, p_p256dh text, p_auth text, p_origin text)
returns boolean language plpgsql security definer set search_path to 'public' as $function$
begin
  if auth.uid() is null then raise exception 'NO_AUTORIZADO'; end if;
  if not exists (select 1 from public.business_members where user_id = auth.uid()) and not public.is_platform_admin() then
    raise exception 'NO_AUTORIZADO';
  end if;
  if coalesce(length(p_endpoint), 0) < 20 or length(p_endpoint) > 1000 or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then
    raise exception 'DATOS_INVALIDOS';
  end if;
  insert into public.push_subs (user_id, endpoint, p256dh, auth, origin)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, nullif(left(coalesce(p_origin, ''), 200), ''))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, origin = excluded.origin;
  return true;
end $function$;
grant execute on function public.save_push_sub2(text, text, text, text) to authenticated;
