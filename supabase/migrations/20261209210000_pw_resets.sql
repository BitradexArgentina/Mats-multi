-- Registro de pedidos de "olvidé mi contraseña" (freno: 3 por correo por hora). Solo lo usa la función mats-recuperar.
create table if not exists public.pw_resets (
  id bigserial primary key,
  email text not null,
  slug text,
  created_at timestamptz not null default now()
);
create index if not exists pw_resets_email_at on public.pw_resets (email, created_at);
alter table public.pw_resets enable row level security;
revoke all on public.pw_resets from anon, authenticated;
