-- Avisos push al celular del dueño (como Luciana): entra una reserva → notificación aunque el celular esté bloqueado.
-- Las claves VAPID y el secreto se cargan aparte en push_cfg (NO van al repo).
create extension if not exists pg_net;

create table if not exists public.push_cfg (
  id int primary key default 1 check (id = 1),
  vapid_pub text not null,
  vapid_priv text not null,
  secret text not null,
  url text not null
);
create table if not exists public.push_subs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
-- Sin políticas: nadie las lee directo, solo las funciones de abajo y la función push.
alter table public.push_cfg enable row level security;
alter table public.push_subs enable row level security;

-- Clave pública para suscribir el celular (no es secreta).
create or replace function public.push_public_key() returns text
language sql stable security definer set search_path = public as $$
  select vapid_pub from public.push_cfg where id = 1;
$$;

create or replace function public.save_push_sub(p_endpoint text, p_p256dh text, p_auth text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NO_AUTORIZADO'; end if;
  if not exists (select 1 from public.business_members where user_id = auth.uid()) and not public.is_platform_admin() then
    raise exception 'NO_AUTORIZADO';
  end if;
  if coalesce(length(p_endpoint), 0) < 20 or length(p_endpoint) > 1000 or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then
    raise exception 'DATOS_INVALIDOS';
  end if;
  insert into public.push_subs (user_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  return true;
end $$;

create or replace function public.drop_push_sub(p_endpoint text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from public.push_subs where endpoint = p_endpoint and user_id = auth.uid();
  return true;
end $$;

-- Aviso de prueba al propio celular. Devuelve si este usuario tiene algún celular registrado.
create or replace function public.test_push() returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare c record;
begin
  if auth.uid() is null then raise exception 'NO_AUTORIZADO'; end if;
  select * into c from public.push_cfg where id = 1;
  if not found then return false; end if;
  perform net.http_post(url := c.url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
    body := jsonb_build_object('test', true, 'user', auth.uid()));
  return exists (select 1 from public.push_subs where user_id = auth.uid());
end $$;

-- Reserva o pedido nuevo: place_order carga los renglones al final, ahí se avisa al equipo del negocio.
create or replace function public.trg_push_order() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare c record;
begin
  if old.items = '[]'::jsonb and new.items <> '[]'::jsonb then
    select * into c from public.push_cfg where id = 1;
    if found then
      perform net.http_post(url := c.url,
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
        body := jsonb_build_object('kind', 'order', 'order', new.id));
    end if;
  end if;
  return new;
exception when others then
  return new; -- un aviso que falla nunca frena una reserva
end $$;
create trigger orders_push after update of items on public.orders
  for each row execute function public.trg_push_order();

revoke all on function public.trg_push_order() from public, anon, authenticated;
revoke all on function public.save_push_sub(text, text, text), public.drop_push_sub(text), public.test_push() from public, anon;
grant execute on function public.save_push_sub(text, text, text), public.drop_push_sub(text), public.test_push() to authenticated;
grant execute on function public.push_public_key() to anon, authenticated;
