-- Ronda 26 (etapa 1, armado rápido): los medios de pago son solo del dueño.
-- Mats (panel maestro) ve si están configurados, pero no puede verlos por dentro ni cambiarlos.
-- Correr al publicar. No borra nada.

-- ¿El usuario es el dueño real de la tienda? (no cuenta ser administrador de Mats)
create or replace function public.pay_owner(p_business uuid)
 returns boolean language sql stable security definer set search_path to 'public'
as $$
  select exists (select 1 from public.business_members m
                 where m.business_id = p_business and m.user_id = auth.uid() and m.role = 'owner');
$$;
grant execute on function public.pay_owner(uuid) to authenticated;

-- Candado en la base: solo el dueño cambia sus datos de cobro (el servidor y los procesos internos siguen pudiendo).
create or replace function public.guard_payments()
 returns trigger language plpgsql security definer set search_path to 'public'
as $$
begin
  if new.payments is distinct from old.payments
     and auth.uid() is not null
     and coalesce(current_setting('mats.internal', true), '') <> '1'
     and not public.pay_owner(new.id) then
    raise exception 'SOLO_DUENO_COBROS';
  end if;
  return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'trg_guard_payments') then
    create trigger trg_guard_payments before update of payments on public.businesses
      for each row execute function public.guard_payments();
  end if;
end $$;

-- Clave de Mercado Pago: solo el dueño real.
create or replace function public.mp_set_token(p_business uuid, p_token text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare t text := trim(coalesce(p_token, ''));
begin
  if not public.pay_owner(p_business) then raise exception 'SOLO_DUENO_COBROS'; end if;
  if t = '' then
    delete from public.mp_keys where business_id = p_business;
    update public.businesses set payments = coalesce(payments, '{}'::jsonb) - 'mpauto' where id = p_business;
    return false;
  end if;
  if t !~ '^APP_USR-[A-Za-z0-9_-]{20,200}$' then raise exception 'CLAVE_MP_INVALIDA'; end if;
  insert into public.mp_keys (business_id, token) values (p_business, t)
    on conflict (business_id) do update set token = excluded.token, updated_at = now();
  update public.businesses set payments = coalesce(payments, '{}'::jsonb) || '{"mpauto": true, "mp": true}'::jsonb where id = p_business;
  return true;
end $$;
grant execute on function public.mp_set_token(uuid, text) to authenticated;
