-- Academia + campus por tienda (traída de Luciana Moyano Academy).
-- Cada tabla lleva business_id: nada se comparte entre tiendas.

-- Límite de cursos por tienda (lo fija Mats en el panel maestro).
alter table public.businesses add column if not exists max_courses integer default 3;

-- ¿La tienda tiene prendido un módulo? (misma regla que lib/features.ts → hasFeature)
create or replace function public.biz_feature(p_business uuid, p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select case when jsonb_typeof(b.features -> p_key) = 'boolean' then (b.features ->> p_key)::boolean end
       from public.businesses b where b.id = p_business),
    (select coalesce((c.plans -> b.plan) ? p_key, false)
       from public.businesses b left join public.platform_cfg c on c.id = 1 where b.id = p_business),
    false)
$$;

-- Academia abierta al público: tienda activa + módulo academia prendido.
create or replace function public.aca_open(p_business uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.businesses b where b.id = p_business and public.biz_live(b.status, b.active_until))
     and public.biz_feature(p_business, 'academia')
$$;

-- Contenido de la academia (textos, cursos, clases, configuración): un JSON por clave, igual que Luciana.
create table if not exists public.academia_cfg (
  business_id uuid not null references public.businesses(id) on delete cascade,
  key text not null,
  val jsonb,
  updated_at timestamptz default now(),
  primary key (business_id, key)
);
create table if not exists public.academia_courses (
  business_id uuid not null references public.businesses(id) on delete cascade,
  id text not null,
  sort integer default 0,
  active boolean default true,
  data jsonb,
  updated_at timestamptz default now(),
  primary key (business_id, id)
);
create table if not exists public.academia_students (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text, email text, wa text, course_id text,
  status text default 'reservado',
  plan text,
  data jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);
create index if not exists academia_students_biz on public.academia_students (business_id, created_at desc);
create index if not exists academia_students_user on public.academia_students (user_id);
create table if not exists public.academia_progress (
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null,
  done boolean default true,
  primary key (business_id, user_id, lesson_id)
);
create table if not exists public.academia_certs (
  business_id uuid not null references public.businesses(id) on delete cascade,
  code text not null,
  user_id uuid default auth.uid(),
  data jsonb,
  created_at timestamptz default now(),
  primary key (business_id, code)
);

alter table public.academia_cfg enable row level security;
alter table public.academia_courses enable row level security;
alter table public.academia_students enable row level security;
alter table public.academia_progress enable row level security;
alter table public.academia_certs enable row level security;

do $$ begin
  -- contenido: lo ve cualquiera si la academia está abierta; lo edita el dueño
  if not exists (select 1 from pg_policies where tablename = 'academia_cfg' and policyname = 'aca_cfg_read') then
    create policy aca_cfg_read on public.academia_cfg for select using (public.aca_open(business_id) or public.is_member(business_id));
    create policy aca_cfg_write on public.academia_cfg for all using (public.is_owner(business_id)) with check (public.is_owner(business_id));
    create policy aca_courses_read on public.academia_courses for select using (public.aca_open(business_id) or public.is_member(business_id));
    create policy aca_courses_write on public.academia_courses for all using (public.is_owner(business_id)) with check (public.is_owner(business_id));
    -- alumnas: el dueño ve las suyas; cada alumna solo sus inscripciones
    create policy aca_st_owner on public.academia_students for all using (public.is_owner(business_id)) with check (public.is_owner(business_id));
    create policy aca_st_self on public.academia_students for select using (user_id = auth.uid());
    create policy aca_pg_self on public.academia_progress for all
      using (user_id = auth.uid() or public.is_owner(business_id))
      with check (user_id = auth.uid() and exists (select 1 from public.academia_students s where s.business_id = academia_progress.business_id and s.user_id = auth.uid()));
    -- certificados: verificables por código (públicos), los emite la alumna de esa academia
    create policy aca_cert_read on public.academia_certs for select using (true);
    create policy aca_cert_ins on public.academia_certs for insert
      with check (exists (select 1 from public.academia_students s where s.business_id = academia_certs.business_id and s.user_id = auth.uid() and s.status in ('pagado', 'senia')));
    create policy aca_cert_owner on public.academia_certs for all using (public.is_owner(business_id)) with check (public.is_owner(business_id));
  end if;
end $$;

-- Límite de cursos: cuenta los cursos propios guardados en el estado de la academia.
create or replace function public.guard_academia_courses()
returns trigger language plpgsql security definer set search_path = public as $$
declare lim int; n int;
begin
  if new.key <> 'state' or public.is_platform_admin() then return new; end if;
  select max_courses into lim from public.businesses where id = new.business_id;
  if lim is null then return new; end if;
  select count(*) into n from jsonb_array_elements(coalesce(new.val -> 'courses', '[]'::jsonb)) c where coalesce(c ->> 'src', '') = '';
  if n > lim then raise exception 'LIMITE_CURSOS: %', lim; end if;
  return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'trg_guard_academia_courses') then
    create trigger trg_guard_academia_courses before insert or update on public.academia_cfg
      for each row execute function public.guard_academia_courses();
  end if;
end $$;
revoke execute on function public.guard_academia_courses() from anon, authenticated, public;

-- Solo la plataforma cambia el límite de cursos.
create or replace function public.guard_business_platform_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_platform_admin() and (
       new.plan is distinct from old.plan
    or new.status is distinct from old.status
    or new.features is distinct from old.features
    or new.slug is distinct from old.slug
    or new.active_until is distinct from old.active_until
    or new.max_items is distinct from old.max_items
    or new.max_staff is distinct from old.max_staff
    or new.max_courses is distinct from old.max_courses) then
    raise exception 'SOLO_PLATAFORMA';
  end if;
  return new;
end $$;

-- Pre-reserva de una compradora (sin cuenta), igual que Luciana.
create or replace function public.academia_reserve(p_business uuid, p_course text, p_name text, p_email text, p_wa text, p_plan text, p_extra jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_email text := lower(trim(p_email)); v_s jsonb := coalesce(p_extra -> 's', '{}'::jsonb);
begin
  if not public.aca_open(p_business) then raise exception 'ACADEMIA_CERRADA'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'EMAIL_INVALIDO'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'FALTA_NOMBRE'; end if;
  if (select count(*) from public.academia_students where business_id = p_business and email = v_email and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'DEMASIADOS_INTENTOS';
  end if;
  -- la compradora nunca se da el acceso sola
  if coalesce(v_s ->> 'st', '') not in ('reservado', 'pendiente') then v_s := jsonb_set(v_s, '{st}', '"reservado"'); end if;
  v_s := v_s - 'exp';
  insert into public.academia_students (business_id, name, email, wa, course_id, status, plan, data)
  values (p_business, left(trim(p_name), 80), v_email, left(regexp_replace(coalesce(p_wa, ''), '\D', '', 'g'), 20), left(p_course, 40),
          v_s ->> 'st', left(p_plan, 20), jsonb_build_object('s', v_s))
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

-- La compradora actualiza su inscripción (comprobante, cuota) con su id + email. Nunca se aprueba sola.
create or replace function public.academia_sync(p_business uuid, p_id bigint, p_email text, p_s jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare r public.academia_students; v_s jsonb := coalesce(p_s, '{}'::jsonb); v_old jsonb;
begin
  select * into r from public.academia_students where id = p_id and business_id = p_business;
  if not found then raise exception 'NO_ENCONTRADO'; end if;
  if not (r.user_id = auth.uid() or lower(r.email) = lower(trim(coalesce(p_email, ''))) ) then raise exception 'NO_AUTORIZADO'; end if;
  v_old := coalesce(r.data -> 's', '{}'::jsonb);
  -- estado y vencimiento los decide el dueño
  if r.status in ('pagado', 'senia', 'rechazado') or coalesce(v_s ->> 'st', '') not in ('reservado', 'pendiente') then
    v_s := jsonb_set(v_s, '{st}', to_jsonb(r.status));
  end if;
  if v_old ? 'exp' then v_s := jsonb_set(v_s, '{exp}', v_old -> 'exp'); else v_s := v_s - 'exp'; end if;
  if v_old ? 'pays' then v_s := jsonb_set(v_s, '{pays}', v_old -> 'pays'); end if;
  update public.academia_students
     set data = jsonb_set(coalesce(data, '{}'::jsonb), '{s}', v_s), status = v_s ->> 'st'
   where id = p_id;
end $$;

-- Aprobar acceso: crea (o reutiliza) el usuario de la alumna con clave temporal. Solo el dueño de esa tienda.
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
  return jsonb_build_object('ok', true, 'existing', v_existing, 'password', v_pass, 'login', lower(r.email));
end $$;

revoke all on function public.academia_grant(bigint) from public, anon;
grant execute on function public.academia_grant(bigint) to authenticated;
grant execute on function public.academia_reserve(uuid, text, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.academia_sync(uuid, bigint, text, jsonb) to anon, authenticated;
grant execute on function public.aca_open(uuid) to anon, authenticated;
grant execute on function public.biz_feature(uuid, text) to anon, authenticated;
