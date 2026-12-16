-- Correr al publicar la ronda 14.
update public.platform_cfg set nowa_since = now() where id = 1 and nowa_since is null;
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'mats-sin-comprobante') then
    perform cron.schedule('mats-sin-comprobante', '* * * * *', 'select public.nowa_cron()');
  end if;
end $$;
