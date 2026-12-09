-- Novedades del Inicio: cada aviso (pedido nuevo, etc.) se marca como leído y deja de aparecer.
create table if not exists public.notice_seen (
  business_id uuid not null references public.businesses(id) on delete cascade,
  ref text not null check (length(ref) between 1 and 80),
  seen_at timestamptz not null default now(),
  primary key (business_id, ref)
);
alter table public.notice_seen enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'notice_seen' and policyname = 'seen: equipo') then
    create policy "seen: equipo" on public.notice_seen for all
      using (public.is_member(business_id)) with check (public.is_member(business_id));
  end if;
end $$;
grant select, insert, delete on public.notice_seen to authenticated;
