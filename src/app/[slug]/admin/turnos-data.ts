import { hasFeature } from "@/lib/features";
import { formatPrice } from "@/lib/format";
import { dayKey, whenShort } from "@/lib/slots";
import type { createClient } from "@/lib/supabase/server";
import type { Booking, Business, Order, Staff } from "@/types/db";
import type { BookingView } from "./booking-card";

type Sb = Awaited<ReturnType<typeof createClient>>;

const PAY_LABEL: Record<string, string> = { transfer: "Transferencia", mp: "Mercado Pago", vip: "VIP" };
export const BK_LABEL: Record<string, string> = {
  pendiente: "Por confirmar",
  reservado: "Reservado",
  completado: "Realizado",
  cancelado: "Cancelado",
  vencido: "Vencido",
  bloqueado: "Bloqueado",
};

/** Arma las tarjetas de turno (con pedido, profesional y montos) para el panel, como en Luciana. */
// Rápido: si los turnos ya traen su pedido (select "*, order:orders(*)") y se pasan los profesionales, no va a la base.
export async function bookingViews(
  supabase: Sb,
  biz: Business,
  bookings: (Booking & { order?: Order | null })[],
  staffList?: Staff[],
): Promise<BookingView[]> {
  const embedded = bookings.every((b) => !b.order_id || b.order);
  const orderIds = embedded ? [] : ([...new Set(bookings.map((b) => b.order_id).filter(Boolean))] as string[]);
  const [{ data: fetched }, { data: staff }] = await Promise.all([
    orderIds.length ? supabase.from("orders").select("*").in("id", orderIds) : Promise.resolve({ data: [] as Order[] }),
    staffList ? Promise.resolve({ data: staffList }) : supabase.from("staff").select("*").eq("business_id", biz.id),
  ]);
  const orders = embedded ? (bookings.map((b) => b.order).filter(Boolean) as Order[]) : fetched;
  const orderOf = new Map(((orders ?? []) as Order[]).map((o) => [o.id, o]));
  const staffOf = new Map(((staff ?? []) as Staff[]).map((x) => [x.id, x.name]));
  const $ = (n: number) => formatPrice(Number(n), biz.currency);
  const canNo = hasFeature(biz, "noshow");
  const longDay = new Intl.DateTimeFormat("es-AR", { timeZone: biz.tz, weekday: "long", day: "numeric", month: "long" });

  return bookings.map((b) => {
    const o = b.order_id ? orderOf.get(b.order_id) : undefined;
    const dur = Math.round((Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 60000);
    const w = whenShort(b.starts_at, dur, biz.tz);
    const [time, end] = w.time.replace(" h", "").split(" a ");
    const paid = o?.pay_status === "pagado";
    const credit = Number(b.credit ?? 0);
    const rest = Math.max(0, Number(b.price) - credit - (paid ? Number(b.due) : 0));
    return {
      id: b.id,
      status: b.status,
      statusLabel: BK_LABEL[b.status] ?? b.status,
      time,
      end,
      day: w.day,
      dayKey: dayKey(Date.parse(b.starts_at), biz.tz),
      dayLabel: longDay.format(new Date(b.starts_at)),
      when: `${w.day} a las ${time} h`,
      service: b.status === "bloqueado" ? b.note || "Horario bloqueado" : b.service,
      client: b.customer.n || (b.status === "bloqueado" ? "" : "Cliente"),
      phone: b.customer.te ?? "",
      pro: b.staff_id ? (staffOf.get(b.staff_id) ?? "—") : "Agenda general",
      total: $(b.price),
      sena: b.due > 0 ? `${$(b.due)}${paid ? " ✓" : ""}` : "",
      pay: o ? (PAY_LABEL[o.pay] ?? o.pay) : "",
      rest: rest > 0 ? $(rest) : "",
      credit: credit > 0 ? `-${$(credit)}${o?.code ? ` (${o.code_kind === "giftcard" ? "gift card" : "cupón"} ${o.code})` : ""}` : "",
      no: o ? `#${o.no}` : "",
      link: o?.access_token ? `/pedido/${o.access_token}/turno/${b.id}` : "",
      noWa: b.status === "pendiente" && !!o && !o.wa_sent_at && o.pay_status !== "pagado",
      addr: biz.contact?.address ?? "",
      selfOn: String((biz.features as Record<string, unknown> | null)?.reagendar ?? "true") === "true" && biz.booking?.self?.on !== false,
      past: Date.parse(b.ends_at) < Date.now(),
      noshow: Boolean(b.noshow),
      ok: Boolean(b.client_ok_at),
      waConf: Boolean(b.wa_conf_at),
      moved: movedText(b.moved_from, biz.tz),
      moves: Number(b.moves ?? 0),
      s: Date.parse(b.starts_at),
      e: Date.parse(b.ends_at),
      rev: /^https:\/\//.test(biz.contact?.google ?? "") ? biz.contact!.google! : "",
      care: b.item_id ? String(biz.booking?.care?.[b.item_id] ?? "").trim() : "",
      canNoshow: canNo && Date.parse(b.starts_at) < Date.now() && ["reservado", "completado", "pendiente"].includes(b.status),
    };
  });
}

/** «Antes: lun 22/12 a las 10:00 h»: el horario que tenía el turno antes de reprogramarse. */
function movedText(from: string | null | undefined, tz: string) {
  if (!from) return "";
  const w = whenShort(from, 0, tz);
  return `Antes: ${w.day} a las ${w.time.replace(" h", "").split(" a ")[0]} h`;
}
