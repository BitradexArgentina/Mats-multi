-- Panel maestro: ver el email del dueño de cada tienda y cambiarle la contraseña.
create or replace function public.platform_owners()
returns table (business_id uuid, email text)
language sql stable security definer set search_path = public as $$
  select m.business_id, u.email::text
  from public.business_members m join auth.users u on u.id = m.user_id
  where m.role = 'owner' and public.is_platform_admin()
$$;

create or replace function public.platform_set_owner_password(p_business uuid, p_password text)
returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  if coalesce(length(p_password), 0) < 8 then raise exception 'CLAVE_CORTA'; end if;
  update auth.users u
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         email_confirmed_at = coalesce(u.email_confirmed_at, now()),
         updated_at = now()
   where u.id in (select m.user_id from public.business_members m where m.business_id = p_business and m.role = 'owner');
end $$;

revoke all on function public.platform_owners() from public, anon;
revoke all on function public.platform_set_owner_password(uuid, text) from public, anon;
grant execute on function public.platform_owners() to authenticated;
grant execute on function public.platform_set_owner_password(uuid, text) to authenticated;
