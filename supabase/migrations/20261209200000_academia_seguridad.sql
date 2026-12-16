-- Seguridad del campus: el contenido de las clases (videos, materiales, descripciones) ya no viaja
-- en la configuración pública. Vive en academia_lessons y solo lo entrega aca_lessons() a quien tiene
-- acceso vigente (pagado o seña con acceso, sin pausa, sin vencer, no expulsado) o al equipo de la tienda.
-- Además avisa al dueño (Novedades + push) la primera vez que cada alumno entra al campus.

create table if not exists public.academia_lessons (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  val jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.academia_lessons enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'academia_lessons' and policyname = 'aca_lessons_team_read') then
    create policy aca_lessons_team_read on public.academia_lessons for select using (public.is_member(business_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'academia_lessons' and policyname = 'aca_lessons_owner_ins') then
    create policy aca_lessons_owner_ins on public.academia_lessons for insert with check (public.is_owner(business_id));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'academia_lessons' and policyname = 'aca_lessons_owner_upd') then
    create policy aca_lessons_owner_upd on public.academia_lessons for update using (public.is_owner(business_id)) with check (public.is_owner(business_id));
  end if;
end $$;

alter table public.academia_lessons add column if not exists comu jsonb not null default '{}'::jsonb;

-- Devuelve {lessons, comu}: clases y link de comunidad solo de los cursos con acceso vigente.
create or replace function public.aca_lessons(p_business uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_all jsonb; v_comu jsonb; v_uid uuid := auth.uid(); v_ok text[]; now_ms bigint := (extract(epoch from now()) * 1000)::bigint; r record; v_slug text; v_ct text;
begin
  select val, comu into v_all, v_comu from public.academia_lessons where business_id = p_business;
  if v_all is null then
    select coalesce(val -> 'lessons', '[]'::jsonb) into v_all from public.academia_cfg where business_id = p_business and key = 'state';
  end if;
  v_all := coalesce(v_all, '[]'::jsonb); v_comu := coalesce(v_comu, '{}'::jsonb);
  if public.is_member(p_business) then return jsonb_build_object('lessons', v_all, 'comu', v_comu); end if;
  if v_uid is null or not public.aca_open(p_business) then return jsonb_build_object('lessons', '[]'::jsonb, 'comu', '{}'::jsonb); end if;
  select slug into v_slug from public.businesses where id = p_business;
  for r in
    select st.id, st.name, st.course_id, st.data from public.academia_students st
     where st.business_id = p_business and st.user_id = v_uid
       and (st.status = 'pagado' or (st.status = 'senia' and public.aca_course_flag(p_business, st.course_id, 'accs')))
       and coalesce((st.data -> 's' ->> 'paused')::boolean, false) = false
       and (coalesce(nullif(st.data -> 's' ->> 'exp', '')::numeric, 0) = 0 or (st.data -> 's' ->> 'exp')::numeric > now_ms)
  loop
    v_ok := array_append(v_ok, r.course_id);
    if r.data ->> 'in_at' is null then
      update public.academia_students set data = data || jsonb_build_object('in_at', now()) where id = r.id;
      select x ->> 't' into v_ct from public.academia_cfg c, jsonb_array_elements(coalesce(c.val -> 'courses', '[]'::jsonb)) x
       where c.business_id = p_business and c.key = 'state' and x ->> 'id' = r.course_id limit 1;
      perform public.biz_event(p_business, 'academia', '🎓', 'Nuevo alumno en el campus',
        coalesce(r.name, 'Un alumno') || ' entró por primera vez' || coalesce(' a «' || v_ct || '»', ''),
        '/' || v_slug || '/academia#/panel', 'aca-in:' || r.id);
    end if;
  end loop;
  if v_ok is null then return jsonb_build_object('lessons', '[]'::jsonb, 'comu', '{}'::jsonb); end if;
  return jsonb_build_object(
    'lessons', coalesce((select jsonb_agg(l) from jsonb_array_elements(v_all) l where l ->> 'cid' = any(v_ok)), '[]'::jsonb),
    'comu', coalesce((select jsonb_object_agg(k, v) from jsonb_each(v_comu) e(k, v) where k = any(v_ok)), '{}'::jsonb));
end $$;
revoke all on function public.aca_lessons(uuid) from public, anon;
grant execute on function public.aca_lessons(uuid) to authenticated;

-- Pasar el contenido actual a la tabla protegida y dejar en la configuración pública solo el índice.
insert into public.academia_lessons (business_id, val)
select business_id, coalesce(val -> 'lessons', '[]'::jsonb) from public.academia_cfg
 where key = 'state' and jsonb_typeof(val -> 'lessons') = 'array'
on conflict (business_id) do update set val = excluded.val, updated_at = now();
update public.academia_cfg c
   set val = jsonb_set(c.val, '{lessons}', coalesce((select jsonb_agg(jsonb_build_object('id', l -> 'id', 'cid', l -> 'cid', 'mod', l -> 'mod', 't', l -> 't', 'type', l -> 'type'))
                                                     from jsonb_array_elements(c.val -> 'lessons') l), '[]'::jsonb))
 where c.key = 'state' and jsonb_typeof(c.val -> 'lessons') = 'array'
   and exists (select 1 from public.academia_lessons al where al.business_id = c.business_id);
