-- Ronda 35: «Eliminar turno» desde el panel (Maty eligió por tarjeta «Ocultar y guardar en Eliminados», 2026-12-21).
-- El turno no se borra: queda oculto y aparece en Historial → Eliminados, con «Restaurar».
-- Si estaba vigente (pendiente, reservado o bloqueo futuro), primero se cancela con bk_set para liberar el horario
-- (mismas reglas que Cancelar: permiso «turnos», pedido y gift card). No manda WhatsApp ni mails.
alter table public.bookings add column if not exists hidden_at timestamptz;

create or replace function public.bk_hide(p_id uuid, p_on boolean)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare b public.bookings%rowtype;
begin
  select * into b from public.bookings where id = p_id;
  if not found then return false; end if;
  if not public.is_member(b.business_id) or not public.can_perm(b.business_id, 'turnos') then raise exception 'NO_AUTORIZADO'; end if;
  if p_on then
    if b.status in ('pendiente', 'reservado', 'bloqueado') and b.ends_at > now() then
      perform public.bk_set(p_id, 'cancelado');
    end if;
    update public.bookings set hidden_at = now() where id = p_id;
  else
    update public.bookings set hidden_at = null where id = p_id;
  end if;
  return true;
end $$;

grant execute on function public.bk_hide(uuid, boolean) to authenticated;
