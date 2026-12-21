-- Equipo con permisos, extras del panel (música, frase del día, soporte) y config de la plataforma.

alter table public.businesses add column if not exists panel jsonb not null default '{}'::jsonb;

-- Config de Mats (una sola fila): WhatsApp de soporte que ven los dueños.
create table if not exists public.platform_cfg (
  id         int primary key default 1 check (id = 1),
  support_wa text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.platform_cfg (id) values (1) on conflict do nothing;
alter table public.platform_cfg enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'platform_cfg' and policyname = 'cfg: leer') then
    create policy "cfg: leer" on public.platform_cfg for select using (auth.uid() is not null);
    create policy "cfg: plataforma edita" on public.platform_cfg for update
      using ((select public.is_platform_admin())) with check ((select public.is_platform_admin()));
  end if;
end $$;
grant select, update on public.platform_cfg to authenticated;

-- El dueño suma a alguien de su equipo (con email y contraseña) y elige qué puede ver.
create or replace function public.team_invite(p_business uuid, p_email text, p_password text, p_name text, p_perms jsonb)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare v_uid uuid; v_email text := lower(trim(p_email)); biz public.businesses%rowtype;
begin
  if not public.is_owner(p_business) then raise exception 'NO_AUTORIZADO'; end if;
  select * into biz from public.businesses where id = p_business;
  if not public.feat_on(biz, 'invitados') then raise exception 'EQUIPO_DESACTIVADO'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'EMAIL_INVALIDO'; end if;
  if (select count(*) from public.business_members where business_id = p_business and role <> 'owner') >= 10 then
    raise exception 'LIMITE_EQUIPO';
  end if;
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
  if exists (select 1 from public.business_members where business_id = p_business and user_id = v_uid) then
    raise exception 'YA_ES_DEL_EQUIPO';
  end if;
  insert into public.business_members (business_id, user_id, role, perms, display_name)
  values (p_business, v_uid, 'guest', coalesce(p_perms, '{}'::jsonb), left(coalesce(trim(p_name), ''), 60));
  return v_uid;
end $$;

-- Lista del equipo con su email (solo el dueño).
create or replace function public.team_list(p_business uuid)
returns table (user_id uuid, email text, role text, perms jsonb, display_name text)
language sql stable security definer set search_path = public as $$
  select m.user_id, u.email::text, m.role, m.perms, m.display_name
    from public.business_members m join auth.users u on u.id = m.user_id
   where m.business_id = p_business and public.is_owner(p_business)
   order by m.role = 'owner' desc, m.created_at;
$$;

revoke all on function public.team_invite(uuid, text, text, text, jsonb), public.team_list(uuid) from public, anon;
grant execute on function public.team_invite(uuid, text, text, text, jsonb), public.team_list(uuid) to authenticated;
