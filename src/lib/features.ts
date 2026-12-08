import type { Business } from "@/types/db";

/** Servicios que Mats prende o apaga por tienda desde el panel maestro. */
export const FEATURES = [
  { key: "turnero", label: "Turnero", hint: "Reservas de turnos online" },
  { key: "fotos", label: "Subir fotos", hint: "Logo, banner y fotos de servicios" },
  { key: "mp_auto", label: "Mercado Pago automático", hint: "El turno se confirma solo al pagar" },
  { key: "avisos", label: "Avisos por email", hint: "Reserva nueva y recordatorios" },
  { key: "cupones", label: "Cupones de descuento", hint: "Códigos con % o monto" },
  { key: "giftcards", label: "Gift cards", hint: "Tarjetas de regalo" },
] as const;

export type FeatureKey = (typeof FEATURES)[number]["key"];

export const PLANS = [
  { key: "free", label: "Prueba" },
  { key: "pro", label: "Pro" },
] as const;

/** Lo que trae cada plan si no se tocó el interruptor. */
const PLAN_DEFAULTS: Record<string, FeatureKey[]> = {
  free: ["turnero", "fotos"],
  pro: ["turnero", "fotos", "mp_auto", "avisos", "cupones", "giftcards"],
};

export function hasFeature(biz: Pick<Business, "plan" | "features">, key: FeatureKey) {
  const v = biz.features?.[key];
  return typeof v === "boolean" ? v : (PLAN_DEFAULTS[biz.plan] ?? []).includes(key);
}

/** La tienda está activa y no venció su plazo (misma regla que la base: biz_live). */
export function isLive(biz: Pick<Business, "status" | "active_until">) {
  return biz.status === "active" && (!biz.active_until || new Date(biz.active_until).getTime() > Date.now());
}

/** Días que le quedan (null = sin vencimiento; 0 o menos = vencida). */
export function daysLeft(biz: Pick<Business, "active_until">) {
  if (!biz.active_until) return null;
  return Math.ceil((new Date(biz.active_until).getTime() - Date.now()) / 864e5);
}
