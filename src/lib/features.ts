import type { Business } from "@/types/db";

/** Servicios que Mats prende o apaga por tienda desde el panel maestro. */
export const FEATURES = [
  { key: "fotos", label: "Subir fotos", hint: "Logo, banner y fotos de servicios" },
  { key: "mp_auto", label: "Mercado Pago automático", hint: "El turno se confirma solo al pagar" },
  { key: "avisos", label: "Avisos por email", hint: "Reserva nueva y recordatorios" },
  { key: "profesionales", label: "Elegir profesional", hint: "Agenda por profesional" },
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
  free: ["fotos"],
  pro: ["fotos", "mp_auto", "avisos", "profesionales", "cupones", "giftcards"],
};

export function hasFeature(biz: Pick<Business, "plan" | "features">, key: FeatureKey) {
  const v = biz.features?.[key];
  return typeof v === "boolean" ? v : (PLAN_DEFAULTS[biz.plan] ?? []).includes(key);
}
