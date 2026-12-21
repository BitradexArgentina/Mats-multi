import { z } from "zod";

/**
 * «Cargar con una foto»: lo que la IA lee de la foto de una lista de precios.
 * Regla: si un dato no está en la foto, queda vacío. Nunca se inventa.
 */
/** Modelo principal (lee mejor letras chicas y columnas) y uno de respaldo si el principal falla. */
export const MODEL = "@cf/meta/llama-4-scout-17b-16e-instruct";
export const MODEL_FALLBACK = "@cf/meta/llama-3.2-11b-vision-instruct";
export const MAX_PHOTOS = 3;
export const PER_DAY = 10;

export const PROMPT = `Sos un lector de listas de precios de negocios de Argentina (estética, peluquería, uñas, salud, clases, etc.).
Leé SOLO lo que está escrito en la imagen y devolvé ÚNICAMENTE un JSON válido, sin texto antes ni después, con esta forma:
{"items":[{"nombre":"","precio":null,"duracion_min":null,"categoria":""}]}
Reglas:
- Un elemento por cada servicio o producto que tenga nombre y precio a la vista.
- NO son servicios (no los incluyas): títulos, encabezados, fechas, notas, aclaraciones, promociones o descuentos generales, ni lo que dice qué incluyen los servicios (por ejemplo «Todos los servicios incluyen…» y la lista que le sigue).
- "precio": número entero en pesos, sin signos ni puntos de miles (ej. "$18.000" -> 18000). Si no se ve el precio, null.
- "duracion_min": duración en minutos solo si está escrita (ej. "1 h 30" -> 90, "45 min" -> 45). Si no está escrita, null.
- Cada precio va con el nombre que está en su MISMO renglón. Si un renglón no tiene precio, no lo incluyas.
- "categoria": el título de la sección donde aparece (ej. «Uñas», «Pestañas»), si hay. Los encabezados de columna como «Precio» o «Valor» NO son categorías. Si no hay sección, "".
- No inventes, no completes ni estimes datos que no estén en la imagen.
- Si la imagen no es una lista de precios, devolvé {"items":[]}.`;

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
  categoria: str(60),
});
export type PhotoRow = z.infer<typeof RowSchema>;

const ReplySchema = z.object({ items: z.array(z.unknown()).max(150) });

/** Saca el JSON de la respuesta del modelo y lo valida renglón por renglón (los inválidos o sin nombre se descartan). */
export function parseReply(raw: unknown): PhotoRow[] {
  let data: unknown = raw;
  if (raw && typeof raw === "object" && "response" in raw) data = (raw as { response: unknown }).response;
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
        fotos: z.array(z.string().url().max(400)).max(2).default([]),
      }),
    )
    .min(1)
    .max(150),
});

/** Mientras Maty lo prueba: el botón solo aparece en estas tiendas (vacío = en todas). */
export const PHOTO_BETA: readonly string[] = ["demo"];
export const photoOn = (slug: string) => PHOTO_BETA.length === 0 || PHOTO_BETA.includes(slug);
