-- Ronda 15 · correr AL PUBLICAR, junto con el despliegue de la función mats-aca-mail nueva
-- (la nueva sabe armar los mails «baja» y «reactiva»; la vieja mandaría un mail de acceso equivocado).

-- Mail automático al expulsar a un estudiante o al volver a habilitarlo.
create or replace function public.aca_state_mail()
returns trigger language plpgsql security definer set search_path = public as $$
declare k text := 'Acceso retirado por la academia';
begin
  if old.status = 'pagado' and new.status = 'rechazado' and coalesce(new.data -> 's' ->> 'motivo', '') = k then
    perform public.aca_mail_queue(new.id, 'baja', null, null, null, 'baja:' || new.id || ':' || (extract(epoch from now()))::bigint);
  elsif old.status = 'rechazado' and new.status = 'pagado' and coalesce(old.data -> 's' ->> 'motivo', '') = k then
    perform public.aca_mail_queue(new.id, 'reactiva', null, null, null, 'reac:' || new.id || ':' || (extract(epoch from now()))::bigint);
  end if;
  return new;
exception when others then return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'aca_state_mail') then
    create trigger aca_state_mail after update of status on public.academia_students
      for each row execute function public.aca_state_mail();
  end if;
end $$;

-- Al volver a habilitar a alguien expulsado no se manda un «comprobante de pago» (no pagó nada nuevo).
create or replace function public.aca_pay_mail()
returns trigger language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb; op numeric; np numeric; amt numeric; lbl text; os text; pn int; cu int;
begin
  if new.status not in ('senia', 'pagado') then return new; end if;
  o := case when tg_op = 'UPDATE' then coalesce(old.data -> 's', '{}'::jsonb) else '{}'::jsonb end;
  n := coalesce(new.data -> 's', '{}'::jsonb);
  os := case when tg_op = 'UPDATE' then old.status else '' end;
  if os = 'rechazado' and coalesce(o ->> 'motivo', '') = 'Acceso retirado por la academia' then return new; end if;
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
