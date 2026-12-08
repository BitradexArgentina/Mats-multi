"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// La base valida que quien llama sea del negocio (is_member) en cada función.

export async function approveOrder(slug: string, orderId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("order_approve", { p_order: orderId });
  if (error) throw new Error(error.message);
  revalidatePath(`/${slug}/admin`);
}

export async function setBooking(slug: string, bookingId: string, status: "reservado" | "completado" | "cancelado") {
  const supabase = await createClient();
  const { error } = await supabase.rpc("bk_set", { p_id: bookingId, p_status: status });
  if (error) throw new Error(error.message);
  revalidatePath(`/${slug}/admin`);
}

/** Cambia el estado de un turno y devuelve el resultado (para la lista con avisos por WhatsApp). */
export async function bookingStatus(
  slug: string,
  bookingId: string,
  status: "reservado" | "cancelado",
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("bk_set", { p_id: bookingId, p_status: status });
  revalidatePath(`/${slug}/admin`);
  if (!error) return { ok: true };
  return {
    ok: false,
    error: error.message.includes("TURNO_OCUPADO")
      ? "Ese horario ya está tomado por otro turno del mismo profesional."
      : "No se pudo actualizar el turno. Probá de nuevo.",
  };
}
