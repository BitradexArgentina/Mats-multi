-- Ronda 15 · Academias: reseñas de estudiantes, duración por curso y mails al expulsar / volver a habilitar.
-- Cada cosa queda atada a su tienda (business_id): ninguna academia ve ni toca lo de otra.

-- ===== 1. Reseñas de estudiantes (con foto opcional y aprobación del dueño) =====
create table if not exists public.academia_reviews (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid,
  student_id bigint references public.academia_students(id) on delete set null,
  course_id text,
  name text not null,
  txt text not null,
  stars int not null default 5 check (stars between 1 and 5),
  photo text,
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobada', 'rechazada')),
  created_at timestamptz not null default now()
);
create index if not exists academia_reviews_biz on public.academia_reviews (business_id, status, created_at desc);
alter table public.academia_reviews enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'academia_reviews' and policyname = 'aca_rev_read') then
    create policy aca_rev_read on public.academia_reviews for select
      using ((status = 'aprobada' and public.aca_open(business_id)) or public.is_owner(business_id) or user_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename = 'academia_reviews' and policyname = 'aca_rev_owner') then
    create policy aca_rev_owner on public.academia_reviews for all
      using (public.is_owner(business_id)) with check (public.is_owner(business_id));
  end if;
end $$;

-- El estudiante deja su reseña: solo si tiene un curso con acceso en ESA academia y las reseñas están prendidas.
create or replace function public.aca_review_add(p_business uuid, p_txt text, p_stars int, p_photo text default null, p_course text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); r record; v_on text; v_n int; v_slug text; v_name text; v_id bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'Entrá al campus para dejar tu reseña'); end if;
  select val -> 'perm' ->> 'resenas' into v_on from public.academia_cfg where business_id = p_business and key = 'state';
  if coalesce(v_on, 'true') = 'false' then return jsonb_build_object('ok', false, 'error', 'Las reseñas están apagadas'); end if;
  select st.id, st.name, st.course_id into r from public.academia_students st
   where st.business_id = p_business and st.user_id = v_uid and st.status in ('pagado', 'senia')
   order by (st.course_id = p_course) desc nulls last, st.id desc limit 1;
  if not found then return jsonb_build_object('ok', false, 'error', 'Solo pueden opinar estudiantes con un curso'); end if;
  p_txt := btrim(coalesce(p_txt, ''));
  if length(p_txt) < 10 then return jsonb_build_object('ok', false, 'error', 'Escribí al menos 10 letras'); end if;
  if length(p_txt) > 400 then p_txt := left(p_txt, 400); end if;
  if p_photo is not null and (p_photo !~ '^data:image/(jpeg|webp);base64,[A-Za-z0-9+/=]+$' or length(p_photo) > 350000) then p_photo := null; end if;
  select count(*) into v_n from public.academia_reviews where business_id = p_business and user_id = v_uid and created_at > now() - interval '30 days';
  if v_n >= 3 then return jsonb_build_object('ok', false, 'error', 'Ya dejaste tus reseñas de este mes. ¡Gracias!'); end if;
  v_name := split_part(btrim(coalesce(r.name, 'Estudiante')), ' ', 1);
  if split_part(btrim(coalesce(r.name, '')), ' ', 2) <> '' then v_name := v_name || ' ' || left(split_part(btrim(r.name), ' ', 2), 1) || '.'; end if;
  insert into public.academia_reviews (business_id, user_id, student_id, course_id, name, txt, stars, photo)
  values (p_business, v_uid, r.id, coalesce(p_course, r.course_id), v_name, p_txt, greatest(1, least(5, coalesce(p_stars, 5))), p_photo)
  returning id into v_id;
  select slug into v_slug from public.businesses where id = p_business;
  perform public.biz_event(p_business, 'academia', '⭐', 'Nueva reseña para aprobar',
    v_name || ' dejó una opinión de ' || greatest(1, least(5, coalesce(p_stars, 5))) || ' estrellas', '/' || v_slug || '/academia#/panel', 'aca-rev:' || v_id);
  return jsonb_build_object('ok', true);
exception when others then return jsonb_build_object('ok', false, 'error', 'No se pudo guardar. Probá de nuevo.');
end $$;
grant execute on function public.aca_review_add(uuid, text, int, text, text) to authenticated;

-- ===== 2. Duración del acceso por curso (días, meses, años o sin vencimiento) =====
-- Lo define el dueño en cada curso (courses[].dur = {n, u}). Cuando una inscripción pasa a «pagado»
-- (aprobada a mano o por Mercado Pago), el vencimiento se calcula con la duración de SU curso.
-- Sin duración propia, sigue la regla general de la academia (pay.meses). Al volver a habilitar a
-- alguien expulsado se respeta el vencimiento que eligió el dueño.
create or replace function public.aca_dur_exp()
returns trigger language plpgsql security definer set search_path = public as $$
declare d jsonb; u text; n numeric; ms numeric; now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if new.status <> 'pagado' then return new; end if;
  if tg_op = 'UPDATE' then
    if old.status = 'pagado' then return new; end if;
    if old.status = 'rechazado' and coalesce(old.data -> 's' ->> 'motivo', '') = 'Acceso retirado por la academia' then return new; end if;
  end if;
  select x -> 'dur' into d from public.academia_cfg c, jsonb_array_elements(coalesce(c.val -> 'courses', '[]'::jsonb)) x
   where c.business_id = new.business_id and c.key = 'state' and x ->> 'id' = new.course_id limit 1;
  u := coalesce(d ->> 'u', '');
  if u = '' then return new; end if;
  n := greatest(coalesce(nullif(d ->> 'n', '')::numeric, 1), 1);
  ms := case u when 'd' then n * 86400000 when 'm' then n * 30 * 86400000 when 'y' then n * 365 * 86400000
                when 'none' then 4102444800000 - now_ms when 'c' then 4102444800000 - now_ms else null end;
  if ms is null then return new; end if;
  new.data := jsonb_set(coalesce(new.data, '{}'::jsonb), '{s}', coalesce(new.data -> 's', '{}'::jsonb) || jsonb_build_object('exp', now_ms + ms::bigint));
  return new;
exception when others then return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'aca_dur_exp') then
    create trigger aca_dur_exp before insert or update of status on public.academia_students
      for each row execute function public.aca_dur_exp();
  end if;
end $$;
