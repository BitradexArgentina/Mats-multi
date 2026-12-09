-- Aviso al dueño (Novedades + push) cuando una alumna se inscribe o manda el comprobante de un curso.
create or replace function public.aca_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_slug text;
begin
  if new.status not in ('reservado', 'pendiente') then return new; end if;
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then return new; end if;
  select slug into v_slug from public.businesses where id = new.business_id;
  perform public.biz_event(new.business_id, 'academia', '🎓',
    case when new.status = 'pendiente' then 'Pago de curso por verificar' else 'Nueva inscripción a un curso' end,
    coalesce(new.name, '') || ' · ' || coalesce(new.data -> 's' ->> 'ord', ''),
    '/' || v_slug || '/academia#/panel', 'aca:' || new.id || ':' || new.status);
  return new;
exception when others then return new;
end $$;
revoke execute on function public.aca_notify() from anon, authenticated, public;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'trg_aca_notify') then
    create trigger trg_aca_notify after insert or update of status on public.academia_students
      for each row execute function public.aca_notify();
  end if;
end $$;
