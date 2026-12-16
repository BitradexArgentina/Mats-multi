/**
 * La descripción de un servicio admite secciones desplegables (como en Luciana):
 *
 *   Texto principal…
 *   ## Qué incluye
 *   - Evaluación de las pestañas naturales.
 *   ## Antes del turno
 *   …
 */
export function splitSections(descr: string) {
  const parts = descr.split(/^##\s+/m);
  const intro = parts.shift()?.trim() ?? "";
  const sections = parts
    .map((p) => {
      const [title, ...rest] = p.split("\n");
      return { title: title.trim(), body: rest.join("\n").trim() };
    })
    .filter((s) => s.title && s.body);
  return { intro, sections };
}

/** Ficha completa del servicio (igual que Luciana): cada punto es un desplegable en la ficha. Vacío = no aparece. */
export const SHEET = [
  { k: "inc", t: "Qué incluye", ph: "Ej: Diseño personalizado, aplicación y recomendaciones de cuidado." },
  { k: "pre", t: "Antes del turno", ph: "Ej: Venir sin maquillaje en los ojos. Llegar 5 minutos antes." },
  { k: "post", t: "Cuidados después", ph: "Ej: No mojar durante 24 horas. No frotar los ojos." },
  { k: "mant", t: "Mantenimiento y retoques", ph: "Ej: Retoque cada 3 semanas para mantenerlo perfecto." },
  { k: "contra", t: "No recomendado si…", ph: "Ej: Tenés una infección en los ojos o estás en tratamiento médico." },
] as const;

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z ]/g, "").trim();

/** Separa la descripción en: texto libre (con otras secciones propias) + los puntos de la ficha. */
export function readSheet(descr: string | null | undefined) {
  const { intro, sections } = splitSections(descr ?? "");
  const sheet: Record<string, string> = {};
  const rest: string[] = [];
  for (const s of sections) {
    const f = SHEET.find((x) => norm(x.t) === norm(s.title));
    if (f && !sheet[f.k]) sheet[f.k] = s.body;
    else rest.push(`## ${s.title}\n${s.body}`);
  }
  return { text: [intro, ...rest].filter(Boolean).join("\n\n"), sheet };
}

/** Arma la descripción guardada: texto libre y después cada punto completo de la ficha como sección «## Título». */
export function writeSheet(text: string, sheet: Record<string, string>) {
  const parts = [text.trim()];
  for (const f of SHEET) {
    const v = (sheet[f.k] ?? "").trim();
    if (v) parts.push(`## ${f.t}\n${v}`);
  }
  return parts.filter(Boolean).join("\n\n");
}
