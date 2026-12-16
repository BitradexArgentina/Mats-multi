/**
 * Estilos que cada tienda puede elegir sin romper la estética Multi Mats:
 * paletas de acento probadas sobre negro, tonos de fondo y combinaciones de letras profesionales.
 * La primera opción de cada lista es la ORIGINAL de Multi Mats.
 */
export type Opt = { key: string; label: string; c: string };

export const PALETTES: Opt[] = [
  { key: "mats", label: "Original Multi Mats (oro)", c: "#d4aa55" },
  { key: "champagne", label: "Champagne", c: "#e2c89a" },
  { key: "rosegold", label: "Rose gold", c: "#dca08c" },
  { key: "nude", label: "Nude", c: "#cfa98f" },
  { key: "perla", label: "Perla", c: "#d8d2c8" },
  { key: "plata", label: "Plata", c: "#b9bec6" },
  { key: "esmeralda", label: "Esmeralda", c: "#5fb79a" },
  { key: "zafiro", label: "Zafiro", c: "#6d97e0" },
  { key: "lavanda", label: "Lavanda", c: "#b39ae0" },
  { key: "bordo", label: "Bordó", c: "#c0566c" },
  { key: "coral", label: "Coral", c: "#e48d70" },
];

export const BACKGROUNDS: Opt[] = [
  { key: "negro", label: "Negro original", c: "#080808" },
  { key: "carbon", label: "Carbón cálido", c: "#11100d" },
  { key: "chocolate", label: "Chocolate", c: "#140e0b" },
  { key: "noche", label: "Azul noche", c: "#0a0d14" },
  { key: "bosque", label: "Verde bosque", c: "#0a110e" },
  { key: "ciruela", label: "Ciruela", c: "#120b12" },
];

/** Letras: títulos + nombres. Las variables CSS se cargan en el layout raíz. */
export const FONTS: { key: string; label: string; title: string; head: string }[] = [
  { key: "mats", label: "Original Multi Mats (Cormorant + Poppins)", title: "var(--font-display)", head: "var(--font-head)" },
  { key: "playfair", label: "Clásica (Playfair + Montserrat)", title: "var(--font-playfair)", head: "var(--font-montserrat)" },
  { key: "bodoni", label: "Revista de moda (Bodoni + Montserrat)", title: "var(--font-bodoni)", head: "var(--font-montserrat)" },
  { key: "lora", label: "Natural (Lora + Poppins)", title: "var(--font-lora)", head: "var(--font-head)" },
  { key: "moderna", label: "Moderna (Montserrat)", title: "var(--font-montserrat)", head: "var(--font-montserrat)" },
];

/** Además de la lista, cada tienda puede elegir cualquier color (#rrggbb). */
export const isHex = (k?: string | null): k is string => /^#[0-9a-f]{6}$/i.test(String(k ?? ""));
const pick = (list: Opt[], k?: string) => (isHex(k) ? { key: k, label: "Color propio", c: k } : (list.find((o) => o.key === k) ?? list[0]));
export const paletteOf = (k?: string) => pick(PALETTES, k);
export const bgOf = (k?: string) => pick(BACKGROUNDS, k);
export const fontOf = (k?: string) => FONTS.find((f) => f.key === k) ?? FONTS[0];

/** Variables CSS para un bloque (tienda, panel o vista previa). */
export function themeVars(t: { accent?: string; bg?: string; font?: string }, fallbackAccent?: string): Record<string, string> {
  const f = fontOf(t.font);
  const v: Record<string, string> = {
    "--brand": t.accent ? paletteOf(t.accent).c : (fallbackAccent ?? PALETTES[0].c),
    "--bg-base": bgOf(t.bg).c,
  };
  // Se pisan las letras solo si no es la original (y nunca una variable consigo misma).
  if (f.title !== "var(--font-display)") v["--font-display"] = f.title;
  if (f.head !== "var(--font-head)") v["--font-head"] = f.head;
  return v;
}
