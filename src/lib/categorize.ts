/**
 * Rubro y categorías de una lista de servicios leída con foto.
 * La categoría agrupa los servicios en la tienda (ej. «Uñas», «Cortes», «Clases grupales»).
 * Si la tienda ya tiene categorías, se reutilizan con la misma escritura para no duplicar.
 */

export const CATEGORIZER = "@cf/mistralai/mistral-small-3.1-24b-instruct";

export const categorizePrompt = (names: string[], rubro: string, existing: string[]) => `Sos experto en negocios de servicios de Argentina (belleza, barbería, peluquería, estética, spa, masajes, tatuajes, salud, odontología, nutrición, psicología, gimnasios, yoga, pilates, danza, clases, idiomas, apoyo escolar, música, fotografía, mascotas, autos, hogar y otros).
${rubro ? `El negocio es del rubro «${rubro}».` : "Primero deducí el rubro del negocio mirando toda la lista."}
${existing.length ? `La tienda ya usa estas categorías: ${existing.slice(0, 20).join(", ")}. Si un servicio entra en una de ellas, usala escrita igual.` : ""}
Servicios:
${names.map((n, i) => `${i + 1}. ${n}`).join("\n")}

Respondé SOLO con:
RUBRO: <rubro en 1 a 4 palabras>
y después un renglón por servicio, en el mismo orden: número | categoría

Reglas para la categoría:
- 1 a 3 palabras, en español, con mayúscula inicial y en plural cuando corresponda (ej. Uñas, Pestañas, Cejas, Cortes, Barba, Color, Faciales, Corporales, Masajes, Depilación, Tatuajes, Consultas, Tratamientos, Clases grupales, Clases individuales, Cursos, Paquetes).
- Agrupá: entre 2 y 6 categorías para toda la lista (no una por servicio).
- Nunca uses palabras como Precio, Servicios, General, Varios u Otros.`;

const clean = (s: string) =>
  s
    .replace(/\*\*/g, "")
    .replace(/^[\s\-•·"«]+|[\s"».:]+$/g, "")
    .trim();

const BAD = /^(precio|precios|servicio|servicios|general|varios|otros|otro|-)$/i;

/** Lee «RUBRO: …» y los renglones «número | categoría». Las categorías se acomodan a las que ya existen. */
export function parseCategories(raw: string, count: number, existing: string[] = []): { rubro: string; cats: string[] } {
  const text = raw.replace(/\r/g, "");
  const rubro = clean(text.match(/RUBRO:\s*(.+)/i)?.[1] ?? "").slice(0, 40);
  const cats = Array.from({ length: count }, () => "");
  const known = new Map(existing.map((e) => [e.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""), e]));
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(\d{1,3})[.)]?\s*\|\s*(.+)$/);
    if (!m) continue;
    const i = Number(m[1]) - 1;
    let c = clean(m[2]).slice(0, 40);
    if (i < 0 || i >= count || !c || BAD.test(c)) continue;
    c = c.charAt(0).toUpperCase() + c.slice(1);
    cats[i] = known.get(c.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")) ?? c;
  }
  return { rubro, cats };
}
