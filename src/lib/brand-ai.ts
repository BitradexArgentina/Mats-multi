/**
 * Etapa 4 del armado rápido: textos de la marca con IA y colores sacados del logo.
 * La IA solo redacta frases cortas con lo que el dueño contó; nunca inventa datos (años, premios, números).
 */

export type BrandAnswers = { name: string; rubro: string; services: string[]; diff: string; tone: "cercano" | "elegante" | "divertido" | "otro"; toneText?: string };

/** Campos que se escriben, con su máximo (los mismos máximos que Marca, para no romper el diseño). */
export const BRAND_FIELDS = [
  { key: "headline", label: "Frase principal de la portada", max: 30 },
  { key: "welcome", label: "Bienvenida (debajo del nombre)", max: 120 },
  { key: "hero_eyebrow", label: "Texto chico arriba del nombre", max: 22 },
  { key: "cta_title", label: "Frase del cartel final", max: 34 },
  { key: "tc_phrase", label: "Frase de la tarjeta del turno", max: 34 },
  { key: "tc_tag", label: "Palabras de abajo de la tarjeta", max: 34 },
  { key: "wkpro", label: "Frase al lado de «Nuestros trabajos»", max: 60 },
  { key: "about", label: "Sobre nosotros", max: 600 },
] as const;
export type BrandKey = (typeof BRAND_FIELDS)[number]["key"];
export type BrandWriting = Record<BrandKey, string>;

const TONE: Record<BrandAnswers["tone"], string> = {
  cercano: "cálido y cercano, como habla el dueño con sus clientes",
  elegante: "elegante y sobrio, de marca premium",
  divertido: "alegre y con energía, sin exagerar",
  otro: "",
};

export function brandPrompt(a: BrandAnswers): string {
  const tone = a.tone === "otro" ? (a.toneText ?? "").slice(0, 160) || TONE.cercano : TONE[a.tone];
  return `Sos redactor de marcas de negocios con reservas online en Argentina. Escribí en español rioplatense con voseo (reservá, elegí, viví), lenguaje neutro e inclusivo (cliente, profesional; nunca "clienta" ni "alumna").
Negocio: ${a.name}
Rubro: ${a.rubro || "a deducir por los servicios"}
Servicios: ${a.services.slice(0, 25).join(", ") || "(sin servicios cargados)"}
Lo que el dueño dice que lo hace distinto: ${a.diff || "(no lo contó)"}
Tono: ${tone}

REGLAS: frases COMPLETAS y CORTAS que terminen bien (nunca cortadas a la mitad). No uses palabras con género para el cliente (listo/lista, bienvenido/a, encantada): usá formas neutras como «te esperamos». No inventes datos (años, premios, cantidad de clientes, títulos, marcas de productos, lugares). No prometas resultados. Sin comillas, sin hashtags, sin emojis salvo en TARJETA_TAG. Respetá los máximos de letras.
Respondé SOLO con estas líneas, cada una empezando con su clave:
FRASE: (máx 30 letras) frase principal de la portada
BIENVENIDA: (máx 120) 1 oración que invita a reservar
CHICO: (máx 22) 2 o 3 palabras arriba del nombre, ej "Turnos online"
CARTEL: (máx 34) pregunta o invitación final para reservar
TARJETA: (máx 34) frase linda para la tarjeta que comparte el cliente
TARJETA_TAG: (máx 34) 3 palabras separadas por " · "
TRABAJOS: (máx 60) frase de confianza para la galería de trabajos
SOBRE: (máx 450) 2 o 3 oraciones para «Sobre nosotros» usando solo lo que contó el dueño`;
}

const KEYS: Record<string, BrandKey> = { FRASE: "headline", BIENVENIDA: "welcome", CHICO: "hero_eyebrow", CARTEL: "cta_title", TARJETA: "tc_phrase", TARJETA_TAG: "tc_tag", TRABAJOS: "wkpro", SOBRE: "about" };

const DANGLING = /\s+(de|del|en|para|por|con|sin|a|al|tu|tus|su|sus|mi|la|el|las|los|un|una|y|o|que|cada|más|muy|se|te)$/i;
/** Corta en el máximo sin dejar media palabra ni terminar en «de», «para», «tu»… (último recurso si la IA se pasa). */
export function cut(s: string, max: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const c = t.slice(0, max + 1);
  const i = c.lastIndexOf(" ");
  let r = (i > max * 0.6 ? c.slice(0, i) : t.slice(0, max)).replace(/[,;:\-–]+$/, "").trim();
  while (DANGLING.test(r)) r = r.replace(DANGLING, "").trim();
  if (r.startsWith("¿") && !r.includes("?")) r = r.slice(1);
  return r;
}

/** Campos que la IA escribió más largos que su máximo (para pedirle que los acorte). */
export function tooLong(raw: Partial<BrandWriting>): BrandKey[] {
  return BRAND_FIELDS.filter((f) => (raw[f.key] ?? "").length > f.max).map((f) => f.key);
}
export function shortenPrompt(raw: Partial<BrandWriting>, keys: BrandKey[]): string {
  const rev = Object.fromEntries(Object.entries(KEYS).map(([a, b]) => [b, a]));
  return `Reescribí cada frase para que tenga como MÁXIMO las letras indicadas, completa y bien terminada, con voseo y sin género para el cliente. Respondé solo con las líneas CLAVE: frase.
${keys.map((k) => `${rev[k]} (máx ${BRAND_FIELDS.find((f) => f.key === k)!.max} letras): ${raw[k]}`).join("\n")}`;
}

/** Saca género al hablarle al cliente (la IA a veces escribe «¿Listo para…?» o «Bienvenida»). */
export function neutral(t: string): string {
  return t
    .replace(/¿\s*(list[oa]s?|preparad[oa]s?)\s+para\s+/gi, "¿Querés ")
    .replace(/\b(list[oa]|preparad[oa])\s+para\s+/gi, "con ganas de ")
    .replace(/\bbienvenid[oa]s?\b/gi, (m) => (m[0] === "B" ? "Te damos la bienvenida" : "te damos la bienvenida"));
}

export function parseBrand(raw: string, keepLong = false): BrandWriting {
  const out = Object.fromEntries(BRAND_FIELDS.map((f) => [f.key, ""])) as BrandWriting;
  for (const line of raw.replace(/\r/g, "").replace(/\*\*/g, "").split("\n")) {
    const m = line.match(/^\s*([A-ZÁÉÍÓÚ_]+)\s*:\s*(.+)$/);
    if (!m) continue;
    const k = KEYS[m[1].toUpperCase()];
    if (!k || out[k]) continue;
    const max = BRAND_FIELDS.find((f) => f.key === k)!.max;
    const v = m[2].replace(/^["«“]+|["»”]+$/g, "").replace(/#\w+/g, "").replace(/\s+/g, " ").trim();
    out[k] = neutral(keepLong ? v : cut(v, max));
  }
  return out;
}

/* ===== Colores del logo ===== */
type Rgb = [number, number, number];
export const hex = ([r, g, b]: Rgb) => "#" + [r, g, b].map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("");
function hsl([r, g, b]: Rgb): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function fromHsl(h: number, s: number, l: number): Rgb {
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}
/** Ajusta un color para que se lea sobre fondo negro (como las paletas de Multi Mats). */
export function readable(c: Rgb): Rgb {
  const [h, s, l] = hsl(c);
  return fromHsl(h, Math.min(Math.max(s, 0.35), 0.8), Math.min(Math.max(l, 0.58), 0.78));
}

/**
 * Colores de marca a partir de los píxeles del logo (RGBA): agrupa por tono, descarta fondo blanco/negro/gris
 * y devuelve hasta 3 colores ya ajustados para fondo negro. Vacío si el logo es en blanco y negro.
 */
export function logoColors(px: ArrayLike<number>): string[] {
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue;
    const c: Rgb = [px[i], px[i + 1], px[i + 2]];
    const [h, s, l] = hsl(c);
    if (s < 0.22 || l < 0.12 || l > 0.92) continue;
    const k = Math.round(h / 20) % 18;
    const x = bins.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
    x.n++; x.r += c[0]; x.g += c[1]; x.b += c[2];
    bins.set(k, x);
  }
  const total = [...bins.values()].reduce((a, x) => a + x.n, 0);
  return [...bins.values()]
    .filter((x) => x.n >= Math.max(8, total * 0.04))
    .sort((a, b) => b.n - a.n)
    .slice(0, 3)
    .map((x) => hex(readable([x.r / x.n, x.g / x.n, x.b / x.n])));
}
