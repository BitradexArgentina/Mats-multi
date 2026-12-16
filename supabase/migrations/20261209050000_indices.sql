-- Prueba de carga (20 tiendas): índices para claves sin índice y funciones de triggers sin acceso público.
create index if not exists bookings_staff_idx on public.bookings (staff_id);
create index if not exists bookings_item_idx on public.bookings (item_id);
create index if not exists items_staff_idx on public.items (staff_id);
create index if not exists push_subs_user_idx on public.push_subs (user_id);
create index if not exists reviews_business_idx on public.reviews (business_id);
create index if not exists staff_user_idx on public.staff (user_id);
create index if not exists staff_items_item_idx on public.staff_items (item_id);
create index if not exists waitlist_item_idx on public.waitlist (item_id);
alter function public.media_business set search_path = public;
alter function public.biz_live set search_path = public;
revoke execute on function public.guard_business_platform_fields() from anon, authenticated, public;
revoke execute on function public.guard_items_limit() from anon, authenticated, public;
revoke execute on function public.guard_staff_limit() from anon, authenticated, public;
