-- Mails de la academia sin fallas: si Brevo o la función fallan, el mail vuelve a la cola (con la clave temporal)
-- y un cron lo reintenta cada 5 minutos, unas 5 veces.
alter table public.academia_mail add column if not exists tries int not null default 0;

create or replace function public.aca_mail_fail(p_ids bigint[], p_pass text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.academia_mail set sent_at = null, tries = tries + 1,
    pass = case when kind = 'acceso' then coalesce(p_pass, pass) else pass end
  where id = any(p_ids);
end $$;
revoke all on function public.aca_mail_fail(bigint[], text) from public, anon, authenticated;

create or replace function public.aca_mail_retry()
returns int language plpgsql security definer set search_path = public, extensions as $$
declare c record; s record; n int := 0;
begin
  select * into c from public.push_cfg where id = 1;
  if not found then return 0; end if;
  for s in select distinct student_id from public.academia_mail
    where sent_at is null and tries < 10 and created_at < now() - interval '2 minutes' and created_at > now() - interval '3 days'
  loop
    update public.academia_mail set tries = tries + 1 where student_id = s.student_id and sent_at is null;
    perform net.http_post(url := replace(c.url, '/mats-push', '/mats-aca-mail'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
      body := jsonb_build_object('student', s.student_id), timeout_milliseconds := 20000);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.aca_mail_retry() from public, anon, authenticated;

do $$ begin
  if not exists (select 1 from cron.job where jobname = 'mats-aca-mail-retry') then
    perform cron.schedule('mats-aca-mail-retry', '*/5 * * * *', 'select public.aca_mail_retry()');
  end if;
end $$;
