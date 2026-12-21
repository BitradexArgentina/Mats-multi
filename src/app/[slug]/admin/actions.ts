"use server";

import { oops } from "@/lib/oops";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/admin";
import { getBusiness } from "@/lib/business";
import { zonedMs } from "@/lib/slots";
import { createClient } from "@/lib/supabase/server";

// La base valida que quien llama sea del negocio (is_member) en cada función.

export async function approveOrder(slug: string, orderId: string) {
  if (!(await requireMember(slug)).can("turnos")) await oops("NO_AUTORIZADO");
  const supabase = await createClient();
  const { error } = await supabase.rpc("order_approve", { p_order: orderId });
  if (error) await oops(error.message);
  revalidatePath(`/${slug}/admin`);
}

export async function setBooking(slug: string, bookingId: string, status: "reservado" | "completado" | "cancelado") {
  if (!(await requireMember(slug)).can("turnos")) await oops("NO_AUTORIZADO");
  const supabase = await createClient();
  const { error } = await supabase.rpc("bk_set", { p_id: bookingId, p_status: status });
  if (error) await oops(error.message);
  revalidatePath(`/${slug}/admin`);
}

/** Cambia el estado de un turno y devuelve el resultado (para la lista con avisos por WhatsApp). */
export async function bookingStatus(
  slug: string,
  bookingId: string,
  status: "reservado" | "cancelado" | "completado",
): Promise<{ ok: boolean; error?: string }> {
  if (!(await requireMember(slug)).can("turnos")) return { ok: false, error: "No tenés permiso para turnos." };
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

/** Eliminar (ocultar) o restaurar un turno. Si estaba vigente, la base lo cancela primero para liberar el horario. */
export async function hideBooking(slug: string, bookingId: string, on: boolean): Promise<{ ok: boolean; error?: string }> {
  if (!(await requireMember(slug)).can("turnos")) return { ok: false, error: "No tenés permiso para turnos." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("bk_hide", { p_id: bookingId, p_on: on });
  revalidatePath(`/${slug}/admin`);
  return error ? { ok: false, error: "No se pudo actualizar el turno. Probá de nuevo." } : { ok: true };
}

/** Confirmación del turno por WhatsApp: una sola vez por turno. first=false si ya se había enviado. */
export async function waConfirm(slug: string, bookingId: string): Promise<{ first: boolean; error?: string }> {
  if (!(await requireMember(slug)).can("turnos")) return { first: false, error: "No tenés permiso para turnos." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("bk_wa_conf", { p_id: bookingId });
  // Antes de publicar el SQL nuevo la función no existe: se deja enviar como antes.
  if (error) return /bk_wa_conf/.test(error.message) ? { first: true } : { first: false, error: "No se pudo enviar. Probá de nuevo." };
  return { first: Boolean(data), error: data ? undefined : "La confirmación de este turno ya se envió." };
}

/** Marcar o desmarcar «No vino». */
export async function markNoshow(slug: string, bookingId: string, val: boolean): Promise<{ ok: boolean; error?: string }> {
  if (!(await requireMember(slug)).can("turnos")) return { ok: false, error: "No tenés permiso para turnos." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("bk_noshow", { p_id: bookingId, p_val: val });
  revalidatePath(`/${slug}/admin`, "layout");
  return error ? { ok: false, error: "No se pudo marcar. Probá de nuevo." } : { ok: true };
}

/** Bloquear un horario a elegir (nadie puede reservar ahí). */
export async function blockSlot(slug: string, _prev: unknown, form: FormData): Promise<{ ok: boolean; error?: string }> {
  if (!(await requireMember(slug)).can("turnos")) return { ok: false, error: "No tenés permiso para turnos." };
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

/** Cargar un turno a mano / sobreturno (la base controla interruptor, permisos y que no se pise). */
export async function manualBooking(slug: string, _prev: unknown, form: FormData): Promise<{ ok: boolean; error?: string }> {
  if (!(await requireMember(slug)).can("turnos")) return { ok: false, error: "No tenés permiso para turnos." };
  const biz = await getBusiness(slug);
  const supabase = await createClient();
  const day = String(form.get("day") ?? "");
  const from = String(form.get("from") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(from)) return { ok: false, error: "Elegí día y hora." };
  const itemId = String(form.get("item") ?? "");
  const { data: item } = itemId
    ? await supabase.from("items").select("id,name,duration_min,price,staff_id").eq("id", itemId).eq("business_id", biz.id).maybeSingle()
    : { data: null };
  const minutes = item?.duration_min ?? Number(form.get("minutes") || 60);
  const price = String(form.get("price") ?? "") !== "" ? Number(form.get("price")) : Number(item?.price ?? 0);
  const staff = String(form.get("staff") ?? "") || item?.staff_id || null;
  const start = new Date(zonedMs(day, Number(from.slice(0, 2)) * 60 + Number(from.slice(3, 5)), biz.tz)).toISOString();
  const { error } = await supabase.rpc("bk_manual", {
    p_business: biz.id,
    p_start: start,
    p_minutes: minutes,
    p_service: item?.name ?? String(form.get("service") ?? ""),
    p_name: String(form.get("name") ?? "").slice(0, 80),
    p_phone: String(form.get("phone") ?? "").slice(0, 30),
    p_price: Number.isFinite(price) ? price : 0,
    p_staff: staff,
    p_item: item?.id ?? null,
    p_over: true,
  });
  revalidatePath(`/${slug}/admin`, "layout");
  if (!error) return { ok: true };
  const m = error.message;
  return {
    ok: false,
    error: m.includes("TURNO_OCUPADO")
      ? "Ese horario ya tiene otro turno de ese profesional. Elegí otro."
      : m.includes("LIMITE_TURNOS")
        ? "Llegaste al límite de turnos del mes de tu plan. Pasate a un plan mayor desde Mi cuenta → Plan."
        : m.includes("SOBRETURNO_DESACTIVADO")
        ? "Esta función no está activa en tu plan."
        : m.includes("FALTAN_DATOS")
          ? "Poné el nombre del cliente."
          : "No se pudo cargar. Probá de nuevo.",
  };
}

/** Lista de espera: marcar como avisada, lista o borrar. */
export async function waitlistSet(slug: string, id: string, status: "avisada" | "listo" | "borrar"): Promise<void> {
  if (!(await requireMember(slug)).can("turnos")) await oops("NO_AUTORIZADO");
  const biz = await getBusiness(slug);
  const supabase = await createClient();
  const q = supabase.from("waitlist");
  const { error } = status === "borrar" ? await q.delete().eq("id", id).eq("business_id", biz.id) : await q.update({ status }).eq("id", id).eq("business_id", biz.id);
  if (error) await oops("ERROR");
  revalidatePath(`/${slug}/admin/agenda`);
}

/** Novedades del Inicio: marca un aviso como leído (y si viene "to", lleva a su sección). */
export async function markSeen(slug: string, refs: string[], to?: string) {
  const { biz, member } = await requireMember(slug);
  if (!member) await oops("NO_AUTORIZADO");
  const supabase = await createClient();
  const rows = refs.slice(0, 100).map((ref) => ({ business_id: biz.id, ref: ref.slice(0, 80) }));
  if (rows.length) await supabase.from("notice_seen").upsert(rows, { onConflict: "business_id,ref", ignoreDuplicates: true });
  revalidatePath(`/${slug}/admin`);
  if (to && to.startsWith(`/${slug}/admin`)) redirect(to);
}
