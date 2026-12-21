-- Blindaje de la academia (auditoría 2026-12-09):
-- 1) El total y la cantidad de cuotas siempre se calculan en el servidor (antes venían del navegador del alumno:
--    se podía pagar solo la seña o 1 cuota y quedar como «pagado»).
-- 2) academia_sync no deja que el alumno cambie lo que decide el dueño o el pago (pagado, cuotas, pausa, certificado).
-- 3) Solo el dueño registra certificados en academia_certs.
-- 4) La clave temporal (aca_cred) solo se puede ver dentro de las 24 h.

create or replace function public.aca_total(p_student bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.academia_students; st jsonb; c jsonb; s jsonb; price numeric; pct numeric := 0; gift numeric := 0;
begin
  select * into r from public.academia_students where id = p_student;
  if not found then return null; end if;
  select val into st from public.academia_cfg where business_id = r.business_id and key = 'state';
  select x into c from jsonb_array_elements(coalesce(st -> 'courses', '[]'::jsonb)) x where x ->> 'id' = r.course_id limit 1;
  if c is null then return null; end if;
  s := coalesce(r.data -> 's', '{}'::jsonb);
  price := coalesce((c ->> 'price')::numeric, 0);
  select coalesce(max((k ->> 'val')::numeric) filter (where k ->> 'type' = 'pct'), 0),
         coalesce(sum((k ->> 'val')::numeric) filter (where k ->> 'type' = 'gift'), 0)
    into pct, gift
    from jsonb_array_elements(coalesce(st -> 'codes', '[]'::jsonb)) k
   where upper(k ->> 'code') in (select upper(v) from jsonb_array_elements_text(coalesce(s -> 'codes', '[]'::jsonb)) v);
  return jsonb_build_object('total', greatest(round(price * (1 - least(pct, 100) / 100)) - gift, 0),
                            'n', greatest(coalesce((c ->> 'cuotas')::int, 1), 1));
end $$;
revoke all on function public.aca_total(bigint) from public, anon, authenticated;

create or replace function public.aca_mp_paid(p_student bigint, p_payment text, p_amount numeric)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare r public.academia_students; s jsonb; st jsonb; due numeric; v_uid uuid; v_pass text; meses int; n int; now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
  total numeric; paid numeric; paidn int; tt jsonb;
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
  tt := public.aca_total(p_student);
  total := coalesce((tt ->> 'total')::numeric, due);          -- siempre del servidor
  n := greatest(coalesce((tt ->> 'n')::int, 1), 1);            -- siempre del curso
  paid := coalesce((s ->> 'paid')::numeric, 0) + p_amount;
  paidn := coalesce((s ->> 'paidN')::int, 0);
  s := s || jsonb_build_object('pay', 'Mercado Pago', 'mp', true, 'at', now_ms, 'comp', '', 'total', total, 'cuotas', n);
  if r.status in ('reservado', 'pendiente') and s ->> 'mode' = 'senia' and paid + 1 < total then
    s := s || jsonb_build_object('st', 'senia', 'paid', paid);
    update public.academia_students set status = 'senia', data = jsonb_set(jsonb_set(data, '{s}', s), '{mp_ids}', coalesce(data -> 'mp_ids', '[]'::jsonb) || to_jsonb(p_payment)) where id = p_student;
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
revoke all on function public.aca_mp_paid(bigint, text, numeric) from public, anon, authenticated;

-- Lo que el alumno nunca puede tocar desde su navegador.
create or replace function public.academia_sync(p_business uuid, p_id bigint, p_email text, p_s jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare r public.academia_students; v_s jsonb := coalesce(p_s, '{}'::jsonb); v_old jsonb; k text;
  locked text[] := array['exp','pays','paid','paidN','paused','certOk','certAt','certCode','total','cuotas','mp','due','mp_ids'];
begin
  select * into r from public.academia_students where id = p_id and business_id = p_business;
  if not found then raise exception 'NO_ENCONTRADO'; end if;
  if not (r.user_id = auth.uid() or lower(r.email) = lower(trim(coalesce(p_email, ''))) ) then raise exception 'NO_AUTORIZADO'; end if;
  v_old := coalesce(r.data -> 's', '{}'::jsonb);
  if r.status in ('pagado', 'senia', 'rechazado') then
    locked := locked || array['mode','codes','plan'];  -- ya pagó: no cambia forma de pago ni cupones
  end if;
  if r.status in ('pagado', 'senia', 'rechazado') or coalesce(v_s ->> 'st', '') not in ('reservado', 'pendiente') then
    v_s := jsonb_set(v_s, '{st}', to_jsonb(r.status));
  end if;
  foreach k in array locked loop
    if v_old ? k then v_s := jsonb_set(v_s, array[k], v_old -> k); else v_s := v_s - k; end if;
  end loop;
  update public.academia_students
     set data = jsonb_set(coalesce(data, '{}'::jsonb), '{s}', v_s), status = v_s ->> 'st'
   where id = p_id;
  if r.status in ('reservado', 'pendiente') then
    v_old := public.aca_total(p_id);
    if v_old is not null then
      update public.academia_students set data = jsonb_set(data, '{s}', (data -> 's') || jsonb_build_object('total', v_old -> 'total', 'cuotas', v_old -> 'n')) where id = p_id;
    end if;
  end if;
end $$;

-- Al reservar, total y cuotas los pone el servidor (no el navegador).
create or replace function public.academia_reserve(p_business uuid, p_course text, p_name text, p_email text, p_wa text, p_plan text, p_extra jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_email text := lower(trim(p_email)); v_s jsonb := coalesce(p_extra -> 's', '{}'::jsonb); tt jsonb;
begin
  if not public.aca_open(p_business) then raise exception 'ACADEMIA_CERRADA'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'EMAIL_INVALIDO'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'FALTA_NOMBRE'; end if;
  if (select count(*) from public.academia_students where business_id = p_business and email = v_email and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'DEMASIADOS_INTENTOS';
  end if;
  if coalesce(v_s ->> 'st', '') not in ('reservado', 'pendiente') then v_s := jsonb_set(v_s, '{st}', '"reservado"'); end if;
  v_s := v_s - array['exp','pays','paid','paidN','paused','certOk','certAt','certCode','mp','due'];
  insert into public.academia_students (business_id, name, email, wa, course_id, status, plan, data)
  values (p_business, left(trim(p_name), 80), v_email, left(regexp_replace(coalesce(p_wa, ''), '\D', '', 'g'), 20), left(p_course, 40),
          v_s ->> 'st', left(p_plan, 20), jsonb_build_object('s', v_s))
  returning id into v_id;
  tt := public.aca_total(v_id);
  if tt is not null then
    update public.academia_students set data = jsonb_set(data, '{s}', (data -> 's') || jsonb_build_object('total', tt -> 'total', 'cuotas', tt -> 'n')) where id = v_id;
  end if;
  return jsonb_build_object('id', v_id);
end $$;

-- La clave temporal se puede ver una sola vez y solo en las primeras 24 h.
create or replace function public.aca_cred(p_business uuid, p_id bigint, p_email text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.academia_students; c jsonb;
begin
  select * into r from public.academia_students where id = p_id and business_id = p_business for update;
  if not found or lower(r.email) <> lower(trim(coalesce(p_email, ''))) then return null; end if;
  c := r.data -> 'cred';
  if c is not null then update public.academia_students set data = data - 'cred' where id = p_id; end if;
  if r.created_at < now() - interval '24 hours' then c := null; end if;
  return jsonb_build_object('status', r.status, 'login', coalesce(c ->> 'login', r.email), 'pass', c ->> 'pass', 's', r.data -> 's');
end $$;

-- Certificados: solo el dueño los registra (la verificación pública lee los del dueño).
alter policy aca_cert_ins on public.academia_certs with check (public.is_owner(business_id));

-- Avisos al dueño (Inicio y notificación): inscripción, pago por verificar, cuota por verificar y pago por Mercado Pago.
create or replace function public.aca_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_slug text; n jsonb := coalesce(new.data -> 's', '{}'::jsonb); o jsonb := '{}'::jsonb; v_ct text; v_amt text; os text := '';
begin
  if tg_op = 'UPDATE' then o := coalesce(old.data -> 's', '{}'::jsonb); os := old.status; end if;
  select slug into v_slug from public.businesses where id = new.business_id;
  select x ->> 't' into v_ct from public.academia_cfg c, jsonb_array_elements(coalesce(c.val -> 'courses', '[]'::jsonb)) x
   where c.business_id = new.business_id and c.key = 'state' and x ->> 'id' = new.course_id limit 1;
  v_ct := coalesce(' · ' || v_ct, '');
  -- Inscripción nueva o comprobante subido.
  if new.status in ('reservado', 'pendiente') and os is distinct from new.status then
    v_amt := case when coalesce((n ->> 'amt')::numeric, 0) > 0 then ' · $' || to_char((n ->> 'amt')::numeric, 'FM999G999G999') else '' end;
    perform public.biz_event(new.business_id, 'academia', case when new.status = 'pendiente' then '🧾' else '📝' end,
      case when new.status = 'pendiente' then 'Alumno para aprobar: revisá el comprobante' else 'Nueva inscripción (todavía sin pagar)' end,
      coalesce(new.name, 'Alumno') || v_ct || v_amt,
      '/' || v_slug || '/academia#/panel', 'aca:' || new.id || ':' || new.status);
  end if;
  -- Cuota o saldo con comprobante para verificar.
  if coalesce(n ->> 'pst', '') = 'pendiente' and coalesce(o ->> 'pst', '') <> 'pendiente' then
    perform public.biz_event(new.business_id, 'academia', '🧾', 'Cuota para aprobar: revisá el comprobante',
      coalesce(new.name, 'Alumno') || v_ct || case when coalesce((n ->> 'pamt')::numeric, 0) > 0 then ' · $' || to_char((n ->> 'pamt')::numeric, 'FM999G999G999') else '' end,
      '/' || v_slug || '/academia#/panel', 'aca-c:' || new.id || ':' || coalesce(n ->> 'paidN', '0'));
  end if;
  -- Pago aprobado solo por Mercado Pago (el acceso ya salió por mail).
  if new.status in ('senia', 'pagado') and coalesce(n ->> 'mp', '') = 'true'
     and (os is distinct from new.status or coalesce((n ->> 'paidN')::int, 0) > coalesce((o ->> 'paidN')::int, 0)) then
    perform public.biz_event(new.business_id, 'academia', '💳',
      case when new.status = 'senia' then 'Seña cobrada por Mercado Pago' else 'Pago cobrado por Mercado Pago' end,
      coalesce(new.name, 'Alumno') || v_ct || ' · el acceso le llegó por mail',
      '/' || v_slug || '/academia#/panel', 'aca-mp:' || new.id || ':' || new.status || ':' || coalesce(n ->> 'paidN', '0'));
  end if;
  return new;
exception when others then return new;
end $$;

-- El aviso también mira los cambios dentro del alumno (cuota subida, pago por Mercado Pago).
create or replace trigger trg_aca_notify after insert or update of status, data on public.academia_students
  for each row execute function public.aca_notify();

-- Mismo correo = mismo alumno: todas sus inscripciones de esa academia quedan en su cuenta («Mis cursos» las muestra juntas,
-- también las que tienen seña o cuotas pendientes). Las clases igual se habilitan solo según el pago (aca_lessons).
create or replace function public.aca_link_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.user_id is null then
      select s.user_id into new.user_id from public.academia_students s
       where s.business_id = new.business_id and lower(s.email) = lower(new.email) and s.user_id is not null limit 1;
    end if;
    return new;
  end if;
  if new.user_id is not null and old.user_id is distinct from new.user_id then
    update public.academia_students set user_id = new.user_id
     where business_id = new.business_id and lower(email) = lower(new.email) and user_id is null and id <> new.id;
  end if;
  return new;
end $$;
create or replace trigger aca_link_ins before insert on public.academia_students for each row execute function public.aca_link_user();
create or replace trigger aca_link_upd after update of user_id on public.academia_students for each row execute function public.aca_link_user();
