import type { Business } from "@/types/db";

/**
 * Textos de la tienda que el dueño puede cambiar desde Marca.
 * Cada uno tiene un máximo de caracteres para no romper el diseño.
 * Si el dueño lo deja vacío, se usa el texto genérico (def).
 */
type Ctx = { services: boolean; mp: boolean; transfer: boolean; whatsapp: boolean };
export type TextDef = { key: string; group: string; label: string; max: number; def: (c: Ctx) => string };

export const TEXTS: TextDef[] = [
  { key: "hero_eyebrow", group: "Portada", label: "Texto chico arriba del nombre", max: 22, def: (c) => (c.services ? "Turnos online" : "Tienda online") },
  { key: "btn_book", group: "Portada", label: "Botón dorado", max: 16, def: () => "Reservar turno" },
  { key: "btn_view", group: "Portada", label: "Botón negro", max: 16, def: (c) => (c.services ? "Ver servicios" : "Ver productos") },
  { key: "cat_eyebrow", group: "Lista de servicios", label: "Texto chico arriba del título", max: 20, def: (c) => (c.services ? "Reservá online" : "Tienda") },
  { key: "cat_title", group: "Lista de servicios", label: "Título de la lista", max: 16, def: (c) => (c.services ? "Servicios" : "Productos") },
  { key: "map_title", group: "Ubicación", label: "Título de la ubicación", max: 18, def: () => "Cómo llegar" },
  { key: "cta_eyebrow", group: "Cartel final", label: "Texto chico", max: 20, def: () => "Agenda abierta" },
  { key: "cta_title", group: "Cartel final", label: "Frase", max: 34, def: () => "¿Lista para tu próximo turno?" },
  { key: "cta_btn", group: "Cartel final", label: "Botón", max: 12, def: () => "Reservar" },
  { key: "tc_phrase", group: "Tarjeta del turno", label: "Frase de la tarjeta", max: 34, def: () => "Hoy me regalo un momento para mí" },
  { key: "tc_tag", group: "Tarjeta del turno", label: "Palabras de abajo", max: 34, def: () => "Belleza · Cuidado · Bienestar" },
];

/** Máximos de los textos que ya existían en Marca. */
export const HEADLINE_MAX = 30;
export const WELCOME_MAX = 120;

export function ctxOf(biz: Pick<Business, "payments" | "contact">, services: boolean): Ctx {
  return { services, mp: Boolean(biz.payments?.mp), transfer: Boolean(biz.payments?.transfer), whatsapp: Boolean(biz.contact?.whatsapp) };
}

/** Texto final: lo que puso el dueño (recortado al máximo) o el genérico. */
export function storeText(biz: Pick<Business, "brand" | "payments" | "contact">, key: string, services: boolean) {
  const d = TEXTS.find((x) => x.key === key);
  if (!d) return "";
  const own = (biz.brand?.texts?.[key] ?? "").trim();
  return own ? own.slice(0, d.max) : d.def(ctxOf(biz, services));
}
