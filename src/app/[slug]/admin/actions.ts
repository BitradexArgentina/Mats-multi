"use server";

import { revalidatePath } from "next/cache";
import { getBusiness } from "@/lib/business";
import { zonedMs } from "@/lib/slots";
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
  status: "reservado" | "cancelado" | "completado",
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

/** Marcar o desmarcar «No vino». */
export async function markNoshow(slug: string, bookingId: string, val: boolean): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("bk_noshow", { p_id: bookingId, p_val: val });
  revalidatePath(`/${slug}/admin`, "layout");
  return error ? { ok: false, error: "No se pudo marcar. Probá de nuevo." } : { ok: true };
}

/** Bloquear un horario a elegir (nadie puede reservar ahí). */
export async function blockSlot(slug: string, _prev: unknown, form: FormData): Promise<{ ok: boolean; error?: string }> {
  const biz = await getBusiness(slug);
  const day = String(form.get("day") ?? "");
  const from = String(form.get("from") ?? "");
  const to = String(form.get("to") ?? "");
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(from) || !/^\d{2}:\d{2}$/.test(to) || to <= from) {
    return { ok: false, error: "Elegí el día y un horario válido (la hora de fin después de la de inicio)." };
  }
  const supabase = await createClient();
  const staff = String(form.get("staff") ?? "");
  const { error } = await supabase.rpc("bk_block", {
    p_business: biz.id,
    p_start: new Date(zonedMs(day, toMin(from), biz.tz)).toISOString(),
    p_end: new Date(zonedMs(day, toMin(to), biz.tz)).toISOString(),
    p_note: String(form.get("note") ?? "").slice(0, 80) || "Bloqueado",
    ...(staff ? { p_staff: staff } : {}),
  });
  revalidatePath(`/${slug}/admin`, "layout");
  if (!error) return { ok: true };
  return {
    ok: false,
    error: /OCUPADO|23P01/.test(error.message) ? "En ese horario ya hay un turno. Elegí otro." : "No se pudo bloquear. Probá de nuevo.",
  };
}
