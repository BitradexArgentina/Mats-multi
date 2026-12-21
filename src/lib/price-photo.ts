import { z } from "zod";

/**
 * «Cargar con una foto»: lo que la IA lee de la foto de una lista de precios.
 * Regla: si un dato no está en la foto, queda vacío. Nunca se inventa.
 */
/** Modelo principal (lee mejor letras chicas y columnas) y uno de respaldo si el principal falla. */
// Medido 2026-12-21 con una lista real: Mistral Small 3.1 leyó 11/11 en 4,4 s; Llama 4 Scout 11/11 en 44 s; Gemma 3 y Llama 3.2 no leyeron nada.
export const MODEL = "@cf/mistralai/mistral-small-3.1-24b-instruct";
export const MODEL_FALLBACK = "@cf/meta/llama-4-scout-17b-16e-instruct";
export const MAX_PHOTOS = 3;
/** Modelos permitidos (para comparar velocidad desde el panel de Mats). */
export const MODELS = [MODEL, MODEL_FALLBACK, "@cf/google/gemma-3-12b-it"] as const;
export const PER_DAY = 10;

export const PROMPT = `Leé esta lista de precios de un negocio de Argentina. Escribí SOLO un renglón por cada servicio o producto que tenga nombre y precio a la vista, con este formato exacto y nada más:
nombre | precio | minutos | categoría
Reglas:
- precio: número entero en pesos, sin $ ni puntos (ej. $18.000 -> 18000).
- minutos: solo si está escrita la duración (ej. 1 h 30 -> 90). Si no, -.
- categoría: el título de sección escrito arriba del servicio (ej. Uñas). Los encabezados de columna como Precio NO son categorías. Si no hay, -.
- Cada precio va con el nombre de su MISMO renglón.
- NO escribas títulos, fechas, notas, promociones, descuentos ni lo que «incluyen» los servicios.
- No inventes nada. Si no es una lista de precios, no escribas nada.`;

const num = z.preprocess((v) => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[^\d]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}, z.number().int().positive().nullable());

const str = (max: number) => z.preprocess((v) => (typeof v === "string" ? v.trim().slice(0, max) : ""), z.string());

export const RowSchema = z.object({
  nombre: str(120),
  precio: num.refine((n) => n === null || n <= 100_000_000),
  duracion_min: num.refine((n) => n === null || n <= 600),
  // Los títulos de la lista suelen venir en mayúsculas («CORTES»): se guardan como «Cortes».
  categoria: z.preprocess((v) => {
    const t = typeof v === "string" ? v.trim().slice(0, 60) : "";
    return t && t === t.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{2}/.test(t) ? t.charAt(0) + t.slice(1).toLowerCase() : t;
  }, z.string()),
});
export type PhotoRow = z.infer<typeof RowSchema>;

const ReplySchema = z.object({ items: z.array(z.unknown()).max(150) });

/** Saca el JSON de la respuesta del modelo y lo valida renglón por renglón (los inválidos o sin nombre se descartan). */
export function parseReply(raw: unknown): PhotoRow[] {
  let data: unknown = raw;
  if (raw && typeof raw === "object" && "response" in raw) data = (raw as { response: unknown }).response;
  if (typeof data === "string" && !/\{[\s\S]*\}/.test(data)) {
    // Formato corto (más rápido de escribir para la IA): «nombre | precio | minutos | categoría».
    const items = data
      .split("\n")
      .map((l) => l.replace(/^[\s*•\-\d.)]+(?=\S)/, "").split("|").map((c) => c.trim()))
      .filter((c) => c.length >= 2 && !/^nombre$/i.test(c[0]))
      .map(([nombre, precio, minutos, categoria]) => ({ nombre, precio, duracion_min: minutos === "-" ? null : minutos, categoria: !categoria || categoria === "-" ? "" : categoria }));
    data = { items };
  }
  if (typeof data === "string") {
    const m = data.match(/\{[\s\S]*\}/);
    if (!m) return [];
    try {
      data = JSON.parse(m[0]);
    } catch {
      return [];
    }
  }
  const top = ReplySchema.safeParse(data);
  if (!top.success) return [];
  const out: PhotoRow[] = [];
  for (const it of top.data.items) {
    const r = RowSchema.safeParse(it);
    // Sin precio no es un servicio (títulos, notas, «incluye…»): se descarta.
    if (r.success && r.data.nombre && r.data.precio !== null) out.push(r.data);
  }
  return out;
}

/** Lo que manda la tabla al tocar «Cargar X servicios». */
export const SaveSchema = z.object({
  business: z.string().uuid(),
  kind: z.enum(["service", "product"]).default("service"),
  rows: z
    .array(
      z.object({
        nombre: z.string().trim().min(1).max(120),
        precio: z.number().int().min(0).max(100_000_000).nullable(),
        duracion_min: z.number().int().min(5).max(600).nullable(),
        categoria: z.string().trim().max(60),
        precio_anterior: z.number().int().min(0).max(100_000_000).nullable().default(null),
        fotos: z.array(z.string().url().max(400)).max(8).default([]),
        corta: z.string().trim().max(120).default(""),
        descripcion: z.string().trim().max(2000).default(""),
      }),
    )
    .min(1)
    .max(150),
});

/** Mientras Maty lo prueba: el botón solo aparece en estas tiendas (vacío = en todas). */
export const PHOTO_BETA: readonly string[] = ["demo", "prueba-ia-tienda", "prueba-ia-academia"];
export const photoOn = (slug: string) => PHOTO_BETA.length === 0 || PHOTO_BETA.includes(slug);

/**
 * Lo que conviene mirar de cada servicio leído (para no revisar 20 tarjetas una por una):
 * sin precio, sin duración, nombre muy corto o precio muy distinto al resto de la lista.
 */
export function doubts(rows: { nombre: string; precio: number | null; duracion_min: number | null }[], svc: boolean): string[][] {
  const ps = rows.map((r) => r.precio ?? 0).filter((p) => p > 0).sort((a, b) => a - b);
  const med = ps.length ? ps[Math.floor(ps.length / 2)] : 0;
  return rows.map((r) => {
    const d: string[] = [];
    if (r.nombre.trim().length < 3) d.push("Nombre muy corto");
    if (!r.precio) d.push("Sin precio");
    else if (ps.length >= 4 && (r.precio > med * 6 || r.precio < med / 6)) d.push("Precio muy distinto al resto");
    if (svc && !r.duracion_min) d.push("Falta la duración");
    return d;
  });
}
