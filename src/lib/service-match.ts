/**
 * Busca, para un servicio leído de una lista, el servicio más parecido de las plantillas por rubro
 * (las tiendas de muestra, con fichas ya revisadas). Sirve para sugerir ficha y duración.
 */
export type TemplateItem = { name: string; short: string; descr: string; duration_min: number | null; kind: string; store: string };

const STOP = new Set(["de", "del", "la", "las", "el", "los", "y", "con", "sin", "en", "para", "por", "a", "al", "o", "u", "un", "una"]);

export function words(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    // Plurales simples: «uñas» = «uña», «pestañas» = «pestaña».
    .map((w) => (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w))
    .filter((w) => w.length > 1 && !STOP.has(w));
}

/** Parecido entre dos nombres: palabras en común sobre las palabras del nombre leído (0 a 1). */
export function similarity(a: string, b: string) {
  const A = new Set(words(a));
  const B = new Set(words(b));
  if (!A.size || !B.size) return 0;
  let common = 0;
  for (const w of A) if (B.has(w)) common++;
  // Pesa los dos lados para que «Uñas» no empate con «Uñas en gel esculpidas XL».
  return (2 * common) / (A.size + B.size);
}

/** El más parecido con al menos 0,6 de parecido, o null. Prefiere el rubro de la tienda si empata. */
export function bestTemplate(name: string, list: TemplateItem[], rubro = ""): TemplateItem | null {
  let best: TemplateItem | null = null;
  let score = 0;
  for (const t of list) {
    const s = similarity(name, t.name) + (rubro && t.store === rubro ? 0.01 : 0);
    if (s > score) {
      score = s;
      best = t;
    }
  }
  return score >= 0.6 ? best : null;
}
