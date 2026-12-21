/**
 * Convierte una lista de precios pegada tal como la tiene el negocio (WhatsApp, Instagram, una nota)
 * en servicios: un renglón = un servicio. Un renglón que termina en «:» (o sin precio) es una categoría.
 *
 *   Pestañas:
 *   Lifting de pestañas $18.000 60 min
 *   Extensiones clásicas - 25000 - 1 h 30
 */
export type ParsedItem = { name: string; price: number; duration: number; category: string; oldPrice?: number; photos?: string[]; short?: string; descr?: string };

const DUR = /(\d+(?:[.,]\d+)?)\s*(h|hs|hora|horas)\b(?:\s*(\d{1,2})\s*(?:m|min|mins|minutos)?\b)?|(\d{1,3})\s*(?:m|min|mins|minutos)\b/i;

export function parsePriceList(text: string, fallbackCategory = "General"): ParsedItem[] {
  const out: ParsedItem[] = [];
  let category = fallbackCategory;
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    let line = raw.replace(/^[\s•\-*·>✨💅👉✅▪️]+/u, "").trim();
    if (!line) continue;
    // Duración: «60 min», «1 h», «1 h 30», «1,5 hs».
    let duration = 0;
    const d = line.match(DUR);
    if (d) {
      if (d[2]) duration = Math.round(Number(d[1].replace(",", ".")) * 60) + (d[3] ? Number(d[3]) : 0);
      else duration = Number(d[4]);
      line = (line.slice(0, d.index) + " " + line.slice((d.index ?? 0) + d[0].length)).trim();
    }
    // Precio: el último número de 3 o más cifras (con $ y puntos de miles).
    const nums = [...line.matchAll(/\$?\s*(\d{1,3}(?:[.,]\d{3})+|\d{3,})(?:[.,]\d{1,2})?/g)];
    const last = nums[nums.length - 1];
    if (!last) {
      // Sin precio: es el título de una categoría.
      const c = line.replace(/[:：]+$/, "").trim();
      if (c) category = c.slice(0, 40);
      continue;
    }
    const price = Number(last[1].replace(/[.,]/g, ""));
    const name = (line.slice(0, last.index) + " " + line.slice((last.index ?? 0) + last[0].length))
      .replace(/[(\[]\s*[)\]]/g, "")
      .replace(/[\s\-–—:|$]+$/g, "")
      .replace(/^[\s\-–—:|]+/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
    if (!name) continue;
    out.push({ name: name.slice(0, 120), price, duration: Math.min(600, Math.max(5, duration || 60)), category });
  }
  return out.slice(0, 100);
}
