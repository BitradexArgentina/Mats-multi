import type { createClient } from "@/lib/supabase/server";
import type { Business, Item } from "@/types/db";
import { parsePriceList, type ParsedItem } from "@/lib/price-list";

/**
 * Herramientas para armar una tienda rápido. Las usa el panel maestro (Armar tienda) y el asistente
 * del dueño (Empezar). Nunca tocan clientes, turnos ni datos de cobro.
 */
type Sb = Awaited<ReturnType<typeof createClient>>;

/** Servicios de muestra que trae toda tienda nueva: no cuentan como «cargados». */
export const SEED = ["Lifting de pestañas", "Perfilado de cejas", "Esmaltado semipermanente", "Limpieza facial profunda"];

/** Tiendas creadas desde esta fecha arrancan con el asistente (las de antes no cambian). */
export const WIZ_FROM = "2026-12-14T20:00:00Z";

/** ¿Esta tienda tiene el asistente pendiente? */
export const wizardPending = (biz: { created_at: string; brand?: { wz?: { done?: boolean } } }) => biz.created_at >= WIZ_FROM && !biz.brand?.wz?.done;

/** Días de la semana: 0 = domingo. */
export const DAY_KEYS = ["1", "2", "3", "4", "5", "6", "0"] as const;
export const DAY_LABEL: Record<string, string> = { "1": "Lunes", "2": "Martes", "3": "Miércoles", "4": "Jueves", "5": "Viernes", "6": "Sábado", "0": "Domingo" };

/** Horarios listos para tocar una vez. */
export const HOURS_PRESETS: { key: string; label: string; days: string[]; from: string; to: string }[] = [
  { key: "lv918", label: "Lunes a viernes, 9 a 18", days: ["1", "2", "3", "4", "5"], from: "09:00", to: "18:00" },
  { key: "ls1020", label: "Lunes a sábado, 10 a 20", days: ["1", "2", "3", "4", "5", "6"], from: "10:00", to: "20:00" },
  { key: "lv1019", label: "Lunes a viernes, 10 a 19", days: ["1", "2", "3", "4", "5"], from: "10:00", to: "19:00" },
  { key: "ms1020", label: "Martes a sábado, 10 a 20", days: ["2", "3", "4", "5", "6"], from: "10:00", to: "20:00" },
];

export function presetDays(key: string) {
  const p = HOURS_PRESETS.find((x) => x.key === key);
  if (!p) return null;
  return Object.fromEntries(DAY_KEYS.map((k) => [k, { on: p.days.includes(k), from: p.from, to: p.to }]));
}

/** Profesional para los servicios nuevos (regla del turnero: todo servicio tiene quién lo da, con horario). */
export async function staffFor(supabase: Sb, biz: Business) {
  const { data } = await supabase.from("staff").select("id").eq("business_id", biz.id).eq("active", true).order("sort").limit(1).maybeSingle();
  if (data) return data.id as string;
  const { data: nw } = await supabase
    .from("staff")
    .insert({ business_id: biz.id, name: "Profesional", active: true, sort: 0, hours: { days: biz.booking?.days ?? {}, off: [] } })
    .select("id")
    .single();
  return (nw?.id as string) ?? null;
}

export async function countActive(supabase: Sb, id: string) {
  const { count } = await supabase.from("items").select("id", { count: "exact", head: true }).eq("business_id", id).eq("active", true);
  return count ?? 0;
}

/** Límite de servicios/productos visibles (plan + adicionales, o el fijo de Mats). null = sin límite. */
export async function maxItemsOf(supabase: Sb, biz: Pick<Business, "id" | "max_items">) {
  const { data, error } = await supabase.rpc("biz_max_items", { p_biz: biz.id });
  return error ? (biz.max_items ?? null) : (data ?? null);
}

/** Cuántos servicios más entran (999 = sin límite). */
export async function roomFor(supabase: Sb, biz: Pick<Business, "id" | "max_items">, replace = false) {
  const lim = await maxItemsOf(supabase, biz);
  return lim == null ? 999 : Math.max(0, lim - (replace ? 0 : await countActive(supabase, biz.id)));
}

/** Oculta (no borra) los servicios activos. Con `onlySeed`, solo los de muestra de Mats. */
export async function hideItems(supabase: Sb, id: string, onlySeed = false) {
  let q = supabase.from("items").update({ active: false }).eq("business_id", id).eq("active", true);
  if (onlySeed) q = q.in("name", SEED);
  await q;
}

/** Copia los servicios y productos activos de otra tienda (o de una demo). Nunca copia clientes, turnos ni cobros. */
export async function copyItems(supabase: Sb, biz: Business, fromId: string, replace: boolean) {
  const { data: its } = await supabase
    .from("items")
    .select("kind,name,category,short,descr,media,price,old_price,duration_min,deposit_pct,stock,retouch_days,sort")
    .eq("business_id", fromId)
    .eq("active", true)
    .order("kind", { ascending: false })
    .order("sort");
  if (!its?.length) return 0;
  // «Reemplazar»: los de antes quedan ocultos (se pueden volver a mostrar desde Servicios).
  if (replace) await hideItems(supabase, biz.id);
  const staff = await staffFor(supabase, biz);
  const room = await roomFor(supabase, biz, replace);
  const rows = its.slice(0, room).map((x) => ({ ...x, business_id: biz.id, active: true, staff_id: x.kind === "service" ? staff : null }));
  if (!rows.length) return 0;
  const { error } = await supabase.from("items").insert(rows);
  if (error) throw error;
  return rows.length;
}

/** Color y estilo de una tienda modelo (sin logo, banner ni textos). */
export function designOf(brand: unknown, keys = ["primary", "accent", "theme", "palette", "font", "bg"]) {
  const b = (brand ?? {}) as Record<string, unknown>;
  return Object.fromEntries(keys.filter((k) => b[k] != null).map((k) => [k, b[k]]));
}

/** Crea servicios (o productos) a partir de una lista de precios pegada. Devuelve [creados, encontrados]. */
export async function pasteItems(supabase: Sb, biz: Business, text: string, opts: { category?: string; kind?: Item["kind"]; replace?: boolean } = {}) {
  return insertParsed(supabase, biz, parsePriceList(text, opts.category?.trim() || "General"), opts);
}

/** Crea los servicios de una lista ya leída (pegada o leída de una foto), respetando el límite del plan. */
export async function insertParsed(supabase: Sb, biz: Business, list: ParsedItem[], opts: { kind?: Item["kind"]; replace?: boolean } = {}) {
  if (!list.length) return [0, 0] as const;
  if (opts.replace) await hideItems(supabase, biz.id);
  const staff = await staffFor(supabase, biz);
  const room = await roomFor(supabase, biz);
  const kind: Item["kind"] = opts.kind === "product" ? "product" : "service";
  const rows = list.slice(0, room).map((x, i) => ({
    business_id: biz.id,
    kind,
    name: x.name,
    category: x.category,
    short: x.short ?? "",
    descr: x.descr ?? "",
    // Nunca más fotos de las que permite el plan (la base lo rechazaría).
    media: (x.photos ?? []).slice(0, Math.min(8, Math.max(1, biz.max_photos ?? 2))).map((url) => ({ url, type: "image" as const })) as Item["media"],
    price: x.price,
    old_price: x.oldPrice && x.oldPrice > x.price ? x.oldPrice : 0,
    duration_min: kind === "service" ? x.duration : null,
    active: true,
    sort: i,
    staff_id: kind === "service" ? staff : null,
  }));
  if (!rows.length) return [0, list.length] as const;
  const { error } = await supabase.from("items").insert(rows);
  if (error) throw error;
  return [rows.length, list.length] as const;
}

/** ¿El plan de la tienda trae «Configuración incluida» (Mats se la arma)? */
export function setupIncluded(biz: Pick<Business, "tier">, meta: Record<string, { setup_inc?: boolean }> | null | undefined) {
  return Boolean(meta?.[biz.tier || "pro"]?.setup_inc);
}

/** Pedido de armado que manda el dueño (Etapa 3). */
export type SetupRequest = {
  id: string;
  business_id: string;
  status: "pedido" | "armado" | "revisar" | "entregado";
  data: {
    rubro?: string;
    list?: string;
    hours?: string;
    hours_txt?: string;
    color?: string;
    logo?: string;
    cover?: string;
    photos?: string[];
    instagram?: string;
    notes?: string;
    /** Extras pedidos (logo, banner, design) y si el armado venía incluido en el plan. */
    extras?: string[];
    inc?: boolean;
    /** Total a pagar aparte (armado si no está incluido + extras), con los precios del momento. */
    total?: number;
    terms_ok?: boolean;
  };
  created_at: string;
  updated_at: string;
};

export const REQ_STATUS: Record<SetupRequest["status"], { label: string; tone: string }> = {
  pedido: { label: "Pedido", tone: "text-amber-300" },
  armado: { label: "En armado", tone: "text-sky-300" },
  revisar: { label: "Para revisar", tone: "text-fuchsia-300" },
  entregado: { label: "Entregado", tone: "text-emerald-300" },
};

/** Precio y condiciones del armado (Panel maestro → Configuración). Montos en pesos, 0 = no se ofrece. */
export type SetupCfg = { price?: number; logo?: number; banner?: number; design?: number; inc?: string; client?: string; terms?: string };

export const SETUP_EXTRAS: { key: "logo" | "banner" | "design"; label: string; hint: string }[] = [
  { key: "logo", label: "Logo profesional", hint: "Diseñamos tu logo desde cero con tu nombre y estilo." },
  { key: "banner", label: "Banner a medida", hint: "La imagen grande de arriba de tu tienda, con tu marca." },
  { key: "design", label: "Diseño personalizado", hint: "Colores, fondo, textos y secciones pensados para tu negocio." },
];

/** Total del armado: el armado (si no viene en el plan) más los extras elegidos. */
export function setupTotal(cfg: SetupCfg, inc: boolean, extras: readonly string[]) {
  return (inc ? 0 : Number(cfg.price) || 0) + SETUP_EXTRAS.filter((e) => extras.includes(e.key)).reduce((a, e) => a + (Number(cfg[e.key]) || 0), 0);
}
