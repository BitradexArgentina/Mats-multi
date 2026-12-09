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
