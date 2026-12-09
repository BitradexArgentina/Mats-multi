-- Mails de la academia: comprobante de cada pago (seña, cuota, saldo o total) y accesos al campus.
-- Cada pago o alta deja un renglón en academia_mail y avisa a la función mats-aca-mail, que junta
-- lo de esa inscripción y manda UN solo mail con la marca de la tienda (Brevo de Multi Mats).

create table if not exists public.academia_mail (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  student_id bigint not null references public.academia_students(id) on delete cascade,
  kind text not null,
  label text,
  amount numeric,
  pass text,
  ref text unique,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.academia_mail enable row level security;
create index if not exists academia_mail_pending on public.academia_mail (student_id) where sent_at is null;

-- ¿El curso tiene prendida esta opción? (p. ej. 'accs' = con la seña ya entra al campus)
create or replace function public.aca_course_flag(p_business uuid, p_course text, p_key text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (x ->> p_key)::boolean from public.academia_cfg c, jsonb_array_elements(coalesce(c.val -> 'courses', '[]'::jsonb)) x
     where c.business_id = p_business and c.key = 'state' and x ->> 'id' = p_course limit 1), false)
$$;

create or replace function public.aca_mail_queue(p_student bigint, p_kind text, p_label text, p_amount numeric, p_pass text, p_ref text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v bigint; b uuid; c record;
begin
  select business_id into b from public.academia_students where id = p_student;
  if b is null then return; end if;
  insert into public.academia_mail (business_id, student_id, kind, label, amount, pass, ref)
  values (b, p_student, p_kind, p_label, p_amount, p_pass, p_ref)
  on conflict (ref) do update set pass = coalesce(excluded.pass, public.academia_mail.pass)
    where public.academia_mail.sent_at is null
  returning id into v;
  if v is null then return; end if;
  select * into c from public.push_cfg where id = 1;
  if found then
    perform net.http_post(url := replace(c.url, '/mats-push', '/mats-aca-mail'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
      body := jsonb_build_object('student', p_student), timeout_milliseconds := 20000);
  end if;
exception when others then null;
end $$;

-- Usuario del alumno (lo crea con clave temporal o usa el que ya tiene ese email).
create or replace function public.aca_user_for(p_student bigint, p_cred boolean default true)
returns table (uid uuid, pass text) language plpgsql security definer set search_path = public, extensions as $$
declare r public.academia_students; v_uid uuid; v_pass text;
begin
  select * into r from public.academia_students where id = p_student;
  if not found then return; end if;
  v_uid := r.user_id;
  if v_uid is null then
    select id into v_uid from auth.users where lower(email) = lower(r.email) limit 1;
  end if;
  if v_uid is null then
    v_pass := upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
    v_uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', lower(r.email), crypt(v_pass, gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb, '{"must_change": true}'::jsonb, now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, jsonb_build_object('sub', v_uid::text, 'email', lower(r.email), 'email_verified', true), 'email', v_uid::text, now(), now(), now());
  end if;
  update public.academia_students set user_id = v_uid where id = p_student and user_id is distinct from v_uid;
  if p_cred then
    if v_pass is not null then
      update public.academia_students set data = jsonb_set(data, '{cred}', jsonb_build_object('login', lower(r.email), 'pass', v_pass)) where id = p_student;
    end if;
    perform public.aca_mail_queue(p_student, 'acceso', null, null, v_pass, 'acc:' || p_student || ':' || v_uid::text);
  end if;
  uid := v_uid; pass := v_pass; return next;
end $$;

-- Cada pago que entra (por Mercado Pago o aprobado por el dueño) deja su comprobante.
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
  amt := case when np > op then np - op else coalesce((n ->> 'amt')::numeric, np, 0) end;
  lbl := case
    when new.status = 'senia' then 'Seña'
    when n ->> 'mode' = 'cuotas' and cu > 1 then 'Cuota ' || greatest(pn, 1) || ' de ' || cu
    when os = 'senia' then 'Saldo'
    when coalesce((n ->> 'total')::numeric, 0) = 0 and coalesce(n ->> 'pack', '') = 'true' then 'Inscripción'
    else 'Pago total' end;
  perform public.aca_mail_queue(new.id, 'pago', lbl, amt, null,
    'pay:' || new.id || ':' || new.status || ':' || np || ':' || pn);
  -- Seña aprobada en un curso donde el dueño eligió que con la seña ya se entra: se crea el acceso.
  if new.status = 'senia' and new.user_id is null and public.aca_course_flag(new.business_id, new.course_id, 'accs') then
    perform public.aca_user_for(new.id, true);
  end if;
  return new;
exception when others then return new;
end $$;

do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'aca_pay_mail') then
    create trigger aca_pay_mail after insert or update of status, data on public.academia_students
      for each row execute function public.aca_pay_mail();
  end if;
end $$;

create or replace function public.academia_grant(p_student bigint)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r public.academia_students; v_uid uuid; v_pass text; v_existing boolean := false;
begin
  select * into r from public.academia_students where id = p_student;
  if not found then return jsonb_build_object('ok', false, 'error', 'No encontrada'); end if;
  if not public.is_owner(r.business_id) then return jsonb_build_object('ok', false, 'error', 'Sin permiso'); end if;
  if coalesce(r.email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'Email inválido'); end if;
  select id into v_uid from auth.users where lower(email) = lower(r.email) limit 1;
  if v_uid is null then
    v_pass := upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
    v_uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', lower(r.email),
      crypt(v_pass, gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb, '{"must_change": true}'::jsonb, now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, jsonb_build_object('sub', v_uid::text, 'email', lower(r.email), 'email_verified', true),
      'email', v_uid::text, now(), now(), now());
  else
    v_existing := true;
  end if;
  update public.academia_students set user_id = v_uid where id = p_student;
  perform public.aca_mail_queue(p_student, 'acceso', null, null, v_pass, 'acc:'||p_student||':'||coalesce(v_uid::text,''));
  return jsonb_build_object('ok', true, 'existing', v_existing, 'password', v_pass, 'login', lower(r.email));
end $$;

create or replace function public.aca_mp_paid(p_student bigint, p_payment text, p_amount numeric)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare r public.academia_students; s jsonb; st jsonb; due numeric; v_uid uuid; v_pass text; meses int; n int; now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
  total numeric; paid numeric; paidn int;
begin
  select * into r from public.academia_students where id = p_student for update;
  if not found then return 'no_existe'; end if;
  s := coalesce(r.data -> 's', '{}'::jsonb);
  if (r.data -> 'mp_ids') ? p_payment then return 'repetido'; end if;
  due := public.aca_due(p_student);
  if due is null then return 'nada_que_cobrar'; end if;
  if p_amount + 1 < due then return 'monto_bajo'; end if;
  select val into st from public.academia_cfg where business_id = r.business_id and key = 'state';
  meses := coalesce((st -> 'pay' ->> 'meses')::int, 12);
  total := coalesce((s ->> 'total')::numeric, due);
  paid := coalesce((s ->> 'paid')::numeric, 0) + p_amount;
  paidn := coalesce((s ->> 'paidN')::int, 0);
  n := greatest(coalesce((s ->> 'cuotas')::int, 1), 1);
  s := s || jsonb_build_object('pay', 'Mercado Pago', 'mp', true, 'at', now_ms, 'comp', '');
  if r.status in ('reservado', 'pendiente') and s ->> 'mode' = 'senia' and due < total then
    -- Seña: lugar reservado, el acceso se habilita al completar el saldo (igual que Luciana).
    s := s || jsonb_build_object('st', 'senia', 'paid', paid);
    update public.academia_students set status = 'senia', data = jsonb_set(jsonb_set(data, '{s}', s), '{mp_ids}', coalesce(data -> 'mp_ids', '[]'::jsonb) || to_jsonb(p_payment)) where id = p_student;
    -- Si el dueño eligió que con la seña ya se entra al campus, se crea el usuario ahora.
    if public.aca_course_flag(r.business_id, r.course_id, 'accs') then
      perform public.aca_user_for(p_student, true);
    end if;
    return 'senia';
  end if;
  if s ->> 'mode' = 'cuotas' then
    paidn := paidn + 1;
    s := s || jsonb_build_object('paidN', paidn, 'due', case when paidn < n then now_ms + 30::bigint * 86400000 else 0 end);
  end if;
  s := s || jsonb_build_object('st', 'pagado', 'paid', least(paid, total), 'fase', 'inicial');
  if r.status <> 'pagado' then s := s || jsonb_build_object('exp', now_ms + meses::bigint * 30 * 86400000); end if;
  select u.uid, u.pass into v_uid, v_pass from public.aca_user_for(p_student, false) u;
  update public.academia_students
     set status = 'pagado', user_id = v_uid,
         data = jsonb_set(jsonb_set(jsonb_set(data, '{s}', s), '{mp_ids}', coalesce(data -> 'mp_ids', '[]'::jsonb) || to_jsonb(p_payment)),
                          '{cred}', jsonb_build_object('login', lower(r.email), 'pass', v_pass))
   where id = p_student;
  perform public.aca_mail_queue(p_student, 'acceso', null, null, v_pass, 'acc:'||p_student||':'||v_uid::text);
  return 'ok';
end $$;

-- El mail sale una vez: la función toma lo pendiente de esa inscripción y borra la clave guardada.
create or replace function public.aca_mail_take(p_student bigint)
returns setof public.academia_mail language plpgsql security definer set search_path = public as $$
declare ids bigint[];
begin
  select array_agg(id) into ids from (select id from public.academia_mail
    where student_id = p_student and sent_at is null order by id for update skip locked) x;
  if ids is null then return; end if;
  return query select * from public.academia_mail where id = any(ids) order by id;
  update public.academia_mail set sent_at = now(), pass = null where id = any(ids);
end $$;

revoke all on function public.aca_mail_take(bigint) from public, anon, authenticated;
grant execute on function public.aca_mail_take(bigint) to service_role;
revoke all on function public.aca_mail_queue(bigint, text, text, numeric, text, text) from public, anon, authenticated;
revoke all on function public.aca_user_for(bigint, boolean) from public, anon, authenticated;
revoke all on function public.aca_course_flag(uuid, text, text) from public, anon, authenticated;
revoke all on function public.aca_mp_paid(bigint, text, numeric) from public, anon, authenticated;
grant execute on function public.aca_mp_paid(bigint, text, numeric) to service_role;
