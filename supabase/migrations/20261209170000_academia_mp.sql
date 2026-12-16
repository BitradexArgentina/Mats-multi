-- Mercado Pago automático para cursos: la alumna paga con el MP de la tienda y entra al campus sola.
-- El monto lo calcula la base con los precios y cupones que cargó el dueño (nunca el navegador).

-- Monto a cobrar ahora para una inscripción (seña, total, cuota o saldo). null = no hay nada para cobrar.
create or replace function public.aca_due(p_student bigint)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare r public.academia_students; st jsonb; c jsonb; s jsonb; price numeric; pct numeric := 0; gift numeric := 0;
  total numeric; pc numeric; n int; paid numeric; paidn int;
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
  total := greatest(round(price * (1 - least(pct, 100) / 100)) - gift, 0);
  pc := coalesce(nullif((c ->> 'sen')::numeric, 0), (st -> 'pay' ->> 'senia')::numeric, 30);
  n := greatest(coalesce((c ->> 'cuotas')::int, 1), 1);
  paid := coalesce((s ->> 'paid')::numeric, 0);
  paidn := coalesce((s ->> 'paidN')::int, 0);
  if r.status in ('reservado', 'pendiente') then
    if s ->> 'mode' = 'senia' then return round(total * pc / 100); end if;
    if s ->> 'mode' = 'cuotas' then return ceil(total / n); end if;
    return total;
  end if;
  if r.status = 'senia' then return greatest(total - paid, 0); end if;
  if r.status = 'pagado' and s ->> 'mode' = 'cuotas' and paidn < n then return ceil(total / n); end if;
  return null;
end $$;

-- Pago aprobado por Mercado Pago (lo llama la función mats-mp con la clave de servicio).
-- Hace lo mismo que «Aceptar» en el panel de la academia y deja lista la clave temporal para mostrarla a la alumna.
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
    return 'senia';
  end if;
  if s ->> 'mode' = 'cuotas' then
    paidn := paidn + 1;
    s := s || jsonb_build_object('paidN', paidn, 'due', case when paidn < n then now_ms + 30::bigint * 86400000 else 0 end);
  end if;
  s := s || jsonb_build_object('st', 'pagado', 'paid', least(paid, total), 'fase', 'inicial');
  if r.status <> 'pagado' then s := s || jsonb_build_object('exp', now_ms + meses::bigint * 30 * 86400000); end if;
  -- Usuario de la alumna (o el que ya tiene con ese email).
  if r.user_id is null then
    select id into v_uid from auth.users where lower(email) = lower(r.email) limit 1;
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
  else
    v_uid := r.user_id;
  end if;
  update public.academia_students
     set status = 'pagado', user_id = v_uid,
         data = jsonb_set(jsonb_set(jsonb_set(data, '{s}', s), '{mp_ids}', coalesce(data -> 'mp_ids', '[]'::jsonb) || to_jsonb(p_payment)),
                          '{cred}', jsonb_build_object('login', lower(r.email), 'pass', v_pass))
   where id = p_student;
  return 'ok';
end $$;

-- La alumna vuelve de Mercado Pago: ve su estado y, una sola vez, su clave temporal.
create or replace function public.aca_cred(p_business uuid, p_id bigint, p_email text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.academia_students; c jsonb;
begin
  select * into r from public.academia_students where id = p_id and business_id = p_business for update;
  if not found or lower(r.email) <> lower(trim(coalesce(p_email, ''))) then return null; end if;
  c := r.data -> 'cred';
  if c is not null then update public.academia_students set data = data - 'cred' where id = p_id; end if;
  return jsonb_build_object('status', r.status, 'login', coalesce(c ->> 'login', r.email), 'pass', c ->> 'pass', 's', r.data -> 's');
end $$;

revoke all on function public.aca_mp_paid(bigint, text, numeric) from public, anon, authenticated;
grant execute on function public.aca_mp_paid(bigint, text, numeric) to service_role;
revoke all on function public.aca_due(bigint) from public, anon, authenticated;
grant execute on function public.aca_due(bigint) to service_role;
grant execute on function public.aca_cred(uuid, bigint, text) to anon, authenticated;
