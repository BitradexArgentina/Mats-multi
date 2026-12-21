-- Pruebas del plan Gratis (ronda 36). Correr en una base de prueba: todo termina en rollback.
begin;
select set_config('t.role', 'service_role', false);
create temp table u(k text, id uuid) on commit drop;
do $t$
declare b uuid; a uuid; p uuid; c uuid; o uuid := gen_random_uuid(); s1 uuid; s2 uuid; i2 uuid; n int; r jsonb; t timestamptz; ok boolean; d record; k int;
begin
  insert into auth.users(id, email) values (o, 'dueno@prueba.test');
  -- Prueba vencida con de más: 12 servicios, 2 profesionales, MP automático.
  insert into businesses(slug, name, plan, tier, active_until, max_staff, features, payments, contact)
  values ('p-vence', 'Vence', 'free', 'pro', now() - interval '4 days', 5, '{"academia":true}', '{"mp":true,"mpauto":true,"transfer":true}', '{"whatsapp":"1100000000"}') returning id into b;
  insert into business_members(business_id, user_id, role) values (b, o, 'owner');
  insert into staff(business_id, name, sort) values (b, 'Uno', 1) returning id into s1;
  insert into staff(business_id, name, sort) values (b, 'Dos', 2) returning id into s2;
  for k in 1..12 loop insert into items(business_id, kind, name, price, duration_min, sort, staff_id) values (b, 'service', 'S' || k, 1000, 30, k, case when k = 2 then s2 else s1 end); end loop;
  select id into i2 from items where business_id = b and name = 'S2';
  insert into businesses(slug, name, plan, tier, active_until) values ('p-aca', 'Aca', 'free', 'academia', now() - interval '4 days') returning id into a;
  insert into businesses(slug, name, plan, tier, active_until) values ('p-paga', 'Paga', 'pro', 'solo', now() - interval '4 days') returning id into p;
  insert into businesses(slug, name, plan, tier, active_until, buy_at) values ('p-compra', 'Compra', 'free', 'solo', now() - interval '4 days', now()) returning id into c;
  insert into businesses(slug, name, plan, active_until) values ('p-viva', 'Viva', 'free', now() + interval '3 days'), ('p-gracia', 'Gracia', 'free', now() - interval '2 days'), ('p-demo', 'Demo', 'free', null);
  perform expire_businesses();
  assert (select plan = 'gratis' and status = 'active' and active_until is null and features = '{}' and tier = 'pro' from businesses where id = b), 'pasa a gratis';
  assert (select count(*) from businesses where id in (a, p, c) and status = 'suspended' and plan <> 'gratis') = 3, 'academia, paga y compra se pausan';
  assert (select count(*) from businesses where slug in ('p-viva', 'p-gracia', 'p-demo') and status = 'active' and plan = 'free') = 3, 'no toca pruebas vivas, en espera ni demos';
  assert (select count(*) from items where business_id = b and active) = 10, 'quedan 10';
  assert (select array_agg(name order by sort) from items where business_id = b and not active) = '{S11,S12}', 'oculta los ultimos';
  assert (select count(*) from staff where business_id = b and active) = 1, 'queda 1 profesional';
  assert (select staff_id = s1 from items where id = i2), 'servicio reasignado';
  assert (select (payments ->> 'mpauto') = 'false' and (payments ->> 'mp') = 'false' and (payments ->> 'transfer') = 'true' from businesses where id = b), 'sin mp auto';
  select feat_on(z, 'turnero') and feat_on(z, 'avisos') and not feat_on(z, 'giftcards') and not feat_on(z, 'academia') and not feat_on(z, 'promo') and not feat_on(z, 'mp_auto') into ok from businesses z where id = b;
  assert ok, 'funciones de fabrica';
  -- Tope de servicios y profesionales.
  begin insert into items(business_id, kind, name, price, duration_min) values (b, 'service', 'X', 1, 30); assert false, 'debia frenar'; exception when raise_exception then assert sqlerrm like 'LIMITE_SERVICIOS%', sqlerrm; end;
  begin update staff set active = true where id = s2; assert false, 'debia frenar'; exception when raise_exception then assert sqlerrm like 'LIMITE_PROFESIONALES%', sqlerrm; end;
  begin update items set media = '["a","b","c"]' where id = i2; assert false, 'debia frenar'; exception when raise_exception then assert sqlerrm like 'LIMITE_FOTOS%', sqlerrm; end;
  -- 30 turnos por mes; cancelar libera.
  for k in 1..30 loop insert into bookings(business_id, item_id, staff_id, service, starts_at, ends_at, pay_mode, price, due, status, customer) values (b, i2, s1, 'S', now() + make_interval(hours => k * 2), now() + make_interval(hours => k * 2 + 1), 'total', 1, 1, 'reservado', '{"n":"A"}'); end loop;
  begin insert into bookings(business_id, item_id, staff_id, service, starts_at, ends_at, pay_mode, price, due, status, customer) values (b, i2, s1, 'S', now() + interval '20 days', now() + interval '20 days 1 hour', 'total', 1, 1, 'pendiente', '{"n":"A"}'); assert false, 'debia frenar'; exception when raise_exception then assert sqlerrm like 'LIMITE_TURNOS%', sqlerrm; end;
  update bookings set status = 'cancelado' where id = (select id from bookings where business_id = b limit 1);
  insert into bookings(business_id, item_id, staff_id, service, starts_at, ends_at, pay_mode, price, due, status, customer) values (b, i2, s1, 'S', now() + interval '20 days', now() + interval '20 days 1 hour', 'total', 1, 1, 'pendiente', '{"n":"A"}');
  -- Una tienda Gratis en el tope puede mover y completar sus turnos.
  update bookings set status = 'completado' where id = (select id from bookings where business_id = b and status = 'reservado' limit 1);
  -- Mails.
  update platform_cfg set gratis = '{"mails":2}' where id = 1;
  assert mail_take_biz('p-vence', 'x') and mail_take_biz('p-vence', 'x') and not mail_take_biz('p-vence', 'x'), 'tope de mails por mes';
  assert mail_take_biz('p-viva', 'x'), 'las demas siguen';
  update platform_cfg set gratis = '{"mails":100,"day_cap":3}' where id = 1;
  assert not mail_take_biz('p-vence', 'x') and mail_take_biz('p-viva', 'x'), 'freno del dia solo para gratis';
  update platform_cfg set gratis = '{}' where id = 1;
  -- El dueño: ve su uso, elige plan, no puede cambiarse la columna.
  perform set_config('t.uid', o::text, true); perform set_config('t.role', 'authenticated', true); perform set_config('mats.internal', '', true);
  r := gratis_use(b); assert (r ->> 'turnos')::int = 30 and (r ->> 'items')::int = 10 and (r ->> 'hidden')::int = 2, r::text;
  begin update businesses set gratis = '{}' where id = b; assert false, 'debia frenar'; exception when raise_exception then assert sqlerrm = 'SOLO_PLATAFORMA', sqlerrm; end;
  begin perform * from gratis_rows(); assert false, 'debia frenar'; exception when raise_exception then assert sqlerrm = 'NO_AUTORIZADO', sqlerrm; end;
  begin perform platform_set_gratis('{"max_turnos":999}'); assert false, 'debia frenar'; exception when raise_exception then assert sqlerrm = 'NO_AUTORIZADO', sqlerrm; end;
  begin perform abono_change_req(b, 'solo', 0, 0); assert false, 'debia frenar'; exception when raise_exception then assert sqlerrm = 'SIN_PLAN_ACTIVO', sqlerrm; end;
  perform abono_set_tier(b, 'inicial');
  assert (select plan = 'gratis' from businesses where id = b), 'elegir plan no da el plan';
  assert abono_price(b) = 37500, 'precio';
  -- Paga: vuelve todo lo oculto.
  perform set_config('t.uid', '', true); perform set_config('t.role', 'service_role', true);
  assert abono_paid(b, 'mp-prueba', 37500) = 'ok', 'pago';
  assert (select plan = 'pro' and tier = 'inicial' and active_until > now() + interval '29 days' and gratis is null and (payments ->> 'mpauto') = 'true' from businesses where id = b), 'plan pago';
  assert (select count(*) from items where business_id = b and active) = 12 and (select count(*) from staff where business_id = b and active) = 2 and (select staff_id = s2 from items where id = i2), 'devuelve lo oculto';
  -- Pagar un plan con el mismo tope no se frena: devuelve hasta donde alcanza.
  update businesses set plan = 'gratis' where id = b;
  update businesses set tier = 'solo', max_staff = 1 where id = b;
  assert abono_paid(b, 'mp-prueba2', 14900) = 'ok', 'pago solo';
  assert (select count(*) from items where business_id = b and active) = 10, 'solo admite 10';
  -- Máximo de tiendas e interruptor.
  update businesses set plan = 'free', active_until = now() - interval '4 days', status = 'active' where id = b;
  update platform_cfg set gratis = '{"max_shops":0}' where id = 1; perform expire_businesses();
  assert (select plan = 'free' and status = 'suspended' from businesses where id = b), 'sin lugar se pausa';
  update businesses set status = 'active' where id = b;
  update platform_cfg set gratis = '{"on":false}' where id = 1; perform expire_businesses();
  assert (select plan = 'free' and status = 'suspended' from businesses where id = b), 'apagado se pausa';
  update platform_cfg set gratis = '{}' where id = 1;
  -- Sin uso.
  update businesses set plan = 'gratis', status = 'active' where id = b;
  update businesses set created_at = now() - interval '200 days', gratis = gratis || jsonb_build_object('at', now() - interval '31 days') where id = b;
  update bookings set created_at = now() - interval '100 days' where business_id = b;
  assert (select step from idle_due() where id = b) = 'idle1', 'primer aviso';
  assert not exists (select 1 from idle_pause()), 'no pausa sin avisar';
  update businesses set gratis = gratis || jsonb_build_object('at', now() - interval '80 days') where id = b;
  assert not exists (select 1 from idle_pause()), 'no pausa sin avisar aunque pasen los dias';
  insert into trial_mails(business_id, step, sent_at) values (b, 'idle1', now() - interval '3 days');
  assert not exists (select 1 from idle_due() where id = b), 'espera entre avisos';
  update trial_mails set sent_at = now() - interval '20 days' where business_id = b;
  assert (select step from idle_due() where id = b) = 'idle2', 'segundo aviso';
  insert into trial_mails(business_id, step, sent_at) values (b, 'idle2', now() - interval '8 days');
  -- Si entra al panel, se reinicia.
  insert into auth.sessions(id, user_id, created_at, updated_at) values (gen_random_uuid(), o, now() - interval '90 days', now() - interval '1 day');
  assert not exists (select 1 from idle_pause()) and (select g.days = 1 and g.s1 is null from gratis_rows() g where g.id = b), 'entrar reinicia';
  delete from auth.sessions where user_id = o;
  select count(*) into n from idle_pause(); assert n = 1, 'pausa una';
  assert (select status = 'suspended' from businesses where id = b), 'pausa';
  perform set_config('t.uid', o::text, true); perform set_config('t.role', 'authenticated', true); perform set_config('mats.internal', '', true);
  perform gratis_wake(b);
  assert (select status = 'active' and not gratis ? 'idle_at' from businesses where id = b), 'el dueño la reabre';
  assert exists (select 1 from items where business_id = b), 'nada se borró';
  assert (select gratis ? 'wake' from businesses where id = b), 'reabrir reinicia los días sin uso';
  assert (gratis_offer() ->> 'open')::boolean = ((select count(*) from businesses where plan = 'gratis' and status = 'active') < (gratis_cfg() ->> 'max_shops')::int), 'oferta';
  raise notice 'TODO OK';
end $t$;
rollback;
