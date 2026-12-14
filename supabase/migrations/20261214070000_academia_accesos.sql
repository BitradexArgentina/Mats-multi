-- Ronda "13 ajustes" (Maty, 2026-12-14), punto 1. Se aplica junto con la publicación del campus nuevo.

-- =====================================================================
-- 1) Academias: accesos independientes por academia con el mismo email.
--    Cada alumno tiene un usuario propio POR ACADEMIA (email interno a...@acceso.multimats.app);
--    el alumno escribe su email real y la academia busca su usuario de ESA academia.
-- =====================================================================
create or replace function public.aca_is_own(p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from auth.users u where u.id = p_uid and u.email like '%@acceso.multimats.app')
$$;
revoke all on function public.aca_is_own(uuid) from public, anon, authenticated;

-- Crea un usuario de academia (clave nueva o hash copiado de un usuario viejo).
create or replace function public.aca_new_auth(p_pass text, p_hash text default null, p_meta jsonb default null) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare v_uid uuid := gen_random_uuid(); v_email text := 'a' || replace(gen_random_uuid()::text, '-', '') || '@acceso.multimats.app';
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
  values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
    coalesce(p_hash, crypt(p_pass, gen_salt('bf'))), now(),
    '{"provider": "email", "providers": ["email"]}'::jsonb, coalesce(p_meta, '{"must_change": true}'::jsonb), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_uid, jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true), 'email', v_uid::text, now(), now(), now());
  return v_uid;
end $$;
revoke all on function public.aca_new_auth(text, text, jsonb) from public, anon, authenticated;

-- Usuario del alumno en ESTA academia (lo crea si no tiene). Nunca usa la cuenta de otra academia ni del panel.
create or replace function public.aca_user_for(p_student bigint, p_cred boolean default true)
returns table(uid uuid, pass text) language plpgsql security definer set search_path = public, extensions as $$
declare r public.academia_students; v_uid uuid; v_pass text;
begin
  select * into r from public.academia_students where id = p_student;
  if not found then return; end if;
  v_uid := r.user_id;
  if v_uid is not null and not public.aca_is_own(v_uid) then v_uid := null; end if;
  if v_uid is null then
    select s.user_id into v_uid from public.academia_students s
     where s.business_id = r.business_id and lower(s.email) = lower(r.email) and s.user_id is not null and public.aca_is_own(s.user_id)
     order by s.created_at limit 1;
  end if;
  if v_uid is null then
    v_pass := upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
    v_uid := public.aca_new_auth(v_pass);
  end if;
  update public.academia_students set user_id = v_uid
   where business_id = r.business_id and lower(email) = lower(r.email) and user_id is distinct from v_uid;
  if p_cred then
    if v_pass is not null then
      update public.academia_students set data = jsonb_set(data, '{cred}', jsonb_build_object('login', lower(r.email), 'pass', v_pass)) where id = p_student;
    end if;
    perform public.aca_mail_queue(p_student, 'acceso', null, null, v_pass, 'acc:' || p_student || ':' || v_uid::text);
  end if;
  uid := v_uid; pass := v_pass; return next;
end $$;

create or replace function public.academia_grant(p_student bigint) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r public.academia_students; v_uid uuid; v_pass text;
begin
  select * into r from public.academia_students where id = p_student;
  if not found then return jsonb_build_object('ok', false, 'error', 'No encontrada'); end if;
  if not public.is_owner(r.business_id) then return jsonb_build_object('ok', false, 'error', 'Sin permiso'); end if;
  if coalesce(r.email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'Email inválido'); end if;
  select f.uid, f.pass into v_uid, v_pass from public.aca_user_for(p_student, false) f;
  perform public.aca_mail_queue(p_student, 'acceso', null, null, v_pass, 'acc:' || p_student || ':' || coalesce(v_uid::text, ''));
  return jsonb_build_object('ok', true, 'existing', v_pass is null, 'password', v_pass, 'login', lower(r.email));
end $$;

create or replace function public.academia_set_pass(p_student bigint, p_pass text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r public.academia_students; v_uid uuid; v_pass text;
begin
  select * into r from public.academia_students where id = p_student;
  if not found then return jsonb_build_object('ok', false, 'error', 'No encontrado'); end if;
  if not public.is_owner(r.business_id) then return jsonb_build_object('ok', false, 'error', 'Sin permiso'); end if;
  if coalesce(r.email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'Usuario o email inválido'); end if;
  v_pass := nullif(trim(coalesce(p_pass, '')), '');
  if v_pass is not null and length(v_pass) < 6 then return jsonb_build_object('ok', false, 'error', 'La clave necesita al menos 6 caracteres'); end if;
  if v_pass is null then v_pass := upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || substr(md5(gen_random_uuid()::text), 1, 4); end if;
  select f.uid into v_uid from public.aca_user_for(p_student, false) f;
  -- El usuario es solo de esta academia: cambiar su clave no toca ninguna otra academia ni el panel.
  update auth.users set encrypted_password = crypt(v_pass, gen_salt('bf')),
    raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"must_change": true}'::jsonb, updated_at = now()
   where id = v_uid and email like '%@acceso.multimats.app';
  perform public.aca_mail_queue(p_student, 'acceso', null, null, v_pass, 'acc:' || p_student || ':' || v_uid::text || ':' || extract(epoch from clock_timestamp())::bigint);
  return jsonb_build_object('ok', true, 'existing', false, 'password', v_pass, 'login', lower(r.email));
end $$;

-- Ingreso: con el email (o usuario) que escribió el alumno, el usuario de ESTA academia.
create or replace function public.aca_login(p_business uuid, p_login text) returns text
language sql stable security definer set search_path = public as $$
  select u.email::text from public.academia_students s join auth.users u on u.id = s.user_id
   where s.business_id = p_business and lower(s.email) = lower(trim(coalesce(p_login, ''))) and u.email like '%@acceso.multimats.app'
   order by s.created_at desc limit 1
$$;
grant execute on function public.aca_login(uuid, text) to anon, authenticated;

-- El alumno cambia su email solo en ESTA academia.
create or replace function public.aca_set_email(p_business uuid, p_email text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v text := lower(trim(coalesce(p_email, '')));
begin
  if auth.uid() is null or not public.aca_is_own(auth.uid()) then return jsonb_build_object('ok', false, 'error', 'Entrá de nuevo al campus'); end if;
  if v !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v) > 120 then return jsonb_build_object('ok', false, 'error', 'Escribí un correo válido'); end if;
  if not exists (select 1 from public.academia_students where business_id = p_business and user_id = auth.uid()) then return jsonb_build_object('ok', false, 'error', 'Sin acceso'); end if;
  if exists (select 1 from public.academia_students where business_id = p_business and lower(email) = v and user_id is distinct from auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'Ese correo ya tiene otro acceso en esta academia');
  end if;
  update public.academia_students set email = v where business_id = p_business and user_id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.aca_set_email(uuid, text) to authenticated;

-- Separar los accesos que ya existían: cada academia recibe su propio usuario (con la misma clave de hoy).
do $$
declare x record; v_new uuid;
begin
  for x in
    select distinct s.business_id, s.user_id, u.encrypted_password, u.raw_user_meta_data
      from public.academia_students s join auth.users u on u.id = s.user_id
     where u.email not like '%@acceso.multimats.app'
  loop
    v_new := public.aca_new_auth(null, x.encrypted_password, coalesce(x.raw_user_meta_data, '{}'::jsonb));
    update public.academia_students set user_id = v_new where business_id = x.business_id and user_id = x.user_id;
    update public.academia_progress set user_id = v_new, lesson_id = replace(lesson_id, x.user_id::text, v_new::text)
     where business_id = x.business_id and user_id = x.user_id;
    update public.academia_certs set user_id = v_new where business_id = x.business_id and user_id = x.user_id;
  end loop;
end $$;

