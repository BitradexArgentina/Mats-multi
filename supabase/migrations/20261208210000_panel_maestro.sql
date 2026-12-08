-- Panel maestro de Mats: servicios prendidos por tienda, protección de plan/estado
-- y alta de negocio con su dueño en un solo paso (solo administradores de la plataforma).

alter table public.businesses add column if not exists features jsonb not null default '{}'::jsonb;

-- El dueño edita su tienda, pero plan, estado y servicios solo los cambia la plataforma.
create or replace function public.guard_business_platform_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Sin usuario (SQL del dueño de la base) se permite; un usuario logueado que no es de la plataforma, no.
  if auth.uid() is not null and not public.is_platform_admin() and (
       new.plan is distinct from old.plan
    or new.status is distinct from old.status
    or new.features is distinct from old.features
    or new.slug is distinct from old.slug) then
    raise exception 'SOLO_PLATAFORMA';
  end if;
  return new;
end $$;

create trigger businesses_guard_platform_fields
  before update on public.businesses
  for each row execute function public.guard_business_platform_fields();

-- Alta de negocio + dueño (crea el usuario con contraseña ya confirmado si no existe).
create or replace function public.platform_create_business(
  p_slug text, p_name text, p_email text, p_password text, p_plan text default 'free'
) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_biz uuid;
  v_uid uuid;
  v_email text := lower(trim(p_email));
begin
  if not public.is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'EMAIL_INVALIDO'; end if;

  insert into public.businesses (slug, name, plan, brand)
  values (lower(trim(p_slug)), trim(p_name), coalesce(p_plan, 'free'),
          '{"primary": "#d4aa55", "theme": "dark"}'::jsonb)
  returning id into v_biz;

  select id into v_uid from auth.users where lower(email) = v_email limit 1;
  if v_uid is null then
    if coalesce(length(p_password), 0) < 8 then raise exception 'CLAVE_CORTA'; end if;
    v_uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
      extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid,
      jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true),
      'email', v_uid::text, now(), now(), now());
  end if;

  insert into public.business_members (business_id, user_id, role)
  values (v_biz, v_uid, 'owner')
  on conflict do nothing;

  return v_biz;
end $$;

revoke all on function public.platform_create_business(text, text, text, text, text) from public, anon;
grant execute on function public.platform_create_business(text, text, text, text, text) to authenticated;
