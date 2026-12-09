// Orden y visibilidad de las secciones de la tienda (la portada siempre va arriba).
export const STORE_SECTIONS = [
  { key: "servicios", label: "Lista de servicios" },
  { key: "giftcards", label: "Gift cards" },
  { key: "formacion", label: "Formación (academia)" },
  { key: "trabajos", label: "Carrusel de trabajos" },
  { key: "mapa", label: "Ubicación" },
  { key: "cartel", label: "Cartel final «Reservar»" },
  { key: "redes", label: "Botones de redes y WhatsApp" },
] as const;
export type SectionKey = (typeof STORE_SECTIONS)[number]["key"];
export type StoreLayout = { order?: string[]; hide?: string[] };

/** Orden final: el guardado (solo claves válidas) y al final las que falten. Los servicios nunca se ocultan. */
export function sectionPlan(l?: StoreLayout | null) {
  const all = STORE_SECTIONS.map((s) => s.key) as SectionKey[];
  const order = [...new Set([...(l?.order ?? []).filter((k): k is SectionKey => all.includes(k as SectionKey)), ...all])];
  const hide = new Set((l?.hide ?? []).filter((k) => k !== "servicios"));
  return order.map((k) => ({ key: k, show: !hide.has(k) }));
}
