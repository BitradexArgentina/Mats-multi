-- Alta manual de alumnos desde el panel de la academia (sin pago) y nueva clave.
-- El dueño crea el acceso con usuario o email y una clave (o la genera), y lo manda por WhatsApp.
-- Por seguridad, solo puede cambiar la clave de cuentas que son únicamente alumnos de SU academia.

create or replace function public.academia_set_pass(p_student bigint, p_pass text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r public.academia_students; v_uid uuid; v_pass text; v_safe boolean;
begin
  select * into r from public.academia_students where id = p_student;
  if not found then return jsonb_build_object('ok', false, 'error', 'No encontrado'); end if;
  if not public.is_owner(r.business_id) then return jsonb_build_object('ok', false, 'error', 'Sin permiso'); end if;
  if coalesce(r.email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'Usuario o email inválido'); end if;
  v_pass := nullif(trim(coalesce(p_pass, '')), '');
  if v_pass is not null and length(v_pass) < 6 then return jsonb_build_object('ok', false, 'error', 'La clave necesita al menos 6 caracteres'); end if;
  if v_pass is null then
    v_pass := upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
  end if;
  select id into v_uid from auth.users where lower(email) = lower(r.email) limit 1;
  if v_uid is null then
    v_uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', lower(r.email), crypt(v_pass, gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb, '{"must_change": true}'::jsonb, now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, jsonb_build_object('sub', v_uid::text, 'email', lower(r.email), 'email_verified', true), 'email', v_uid::text, now(), now(), now());
  else
    v_safe := not exists (select 1 from public.business_members where user_id = v_uid)
          and not exists (select 1 from public.platform_admins where user_id = v_uid)
          and not exists (select 1 from public.academia_students where (user_id = v_uid or lower(email) = lower(r.email)) and business_id <> r.business_id);
    if not v_safe then
      update public.academia_students set user_id = v_uid where id = p_student;
      return jsonb_build_object('ok', true, 'existing', true, 'password', null, 'login', lower(r.email));
    end if;
    update auth.users set encrypted_password = crypt(v_pass, gen_salt('bf')),
      raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"must_change": true}'::jsonb, updated_at = now()
     where id = v_uid;
  end if;
  update public.academia_students set user_id = v_uid where id = p_student;
  perform public.aca_mail_queue(p_student, 'acceso', null, null, v_pass, 'acc:' || p_student || ':' || v_uid::text || ':' || extract(epoch from clock_timestamp())::bigint);
  return jsonb_build_object('ok', true, 'existing', false, 'password', v_pass, 'login', lower(r.email));
end $$;

revoke all on function public.academia_set_pass(bigint, text) from public, anon;
grant execute on function public.academia_set_pass(bigint, text) to authenticated;

-- Alumnos cargados a mano (free): no llevan comprobante de pago, solo el mail de acceso.
create or replace function public.aca_pay_mail()
returns trigger language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb; op numeric; np numeric; amt numeric; lbl text; os text; pn int; cu int;
begin
  if new.status not in ('senia', 'pagado') then return new; end if;
  o := case when tg_op = 'UPDATE' then coalesce(old.data -> 's', '{}'::jsonb) else '{}'::jsonb end;
  n := coalesce(new.data -> 's', '{}'::jsonb);
  os := case when tg_op = 'UPDATE' then old.status else '' end;
  op := coalesce((o ->> 'paid')::numeric, 0);
  np := coalesce((n ->> 'paid')::numeric, 0);
  pn := coalesce((n ->> 'paidN')::int, 0);
  cu := greatest(coalesce((n ->> 'cuotas')::int, 1), 1);
  if not (np > op or os is distinct from new.status or pn > coalesce((o ->> 'paidN')::int, 0)) then return new; end if;
  if coalesce(n ->> 'free', '') = 'true' and np = 0 then return new; end if;
  amt := case when np > op then np - op else coalesce((n ->> 'amt')::numeric, np, 0) end;
  lbl := case
    when new.status = 'senia' then 'Seña'
    when n ->> 'mode' = 'cuotas' and cu > 1 then 'Cuota ' || greatest(pn, 1) || ' de ' || cu
    when os = 'senia' then 'Saldo'
    when coalesce((n ->> 'total')::numeric, 0) = 0 and coalesce(n ->> 'pack', '') = 'true' then 'Inscripción'
    else 'Pago total' end;
  perform public.aca_mail_queue(new.id, 'pago', lbl, amt, null,
    'pay:' || new.id || ':' || new.status || ':' || np || ':' || pn);
  if new.status = 'senia' and new.user_id is null and public.aca_course_flag(new.business_id, new.course_id, 'accs') then
    perform public.aca_user_for(new.id, true);
  end if;
  return new;
exception when others then return new;
end $$;
