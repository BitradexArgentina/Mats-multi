import type { Business } from "@/types/db";

/** Grupos de interruptores del panel maestro. */
export const FEATURE_GROUPS = [
  { key: "base", label: "Básico" },
  { key: "turnos", label: "Turnos" },
  { key: "clientas", label: "Clientes" },
  { key: "ventas", label: "Ventas y fidelidad" },
  { key: "tienda", label: "Tienda" },
  { key: "panel", label: "Panel del dueño" },
  { key: "avisos", label: "Avisos y calendario" },
  { key: "academia", label: "Academia y campus" },
] as const;

/** Servicios que Mats prende o apaga por tienda desde el panel maestro. soon = se está construyendo. */
export const FEATURES = [
  { key: "turnero", group: "base", label: "Turnero", hint: "Reservas de turnos online" },
  { key: "fotos", group: "base", label: "Subir fotos", hint: "Logo, banner y fotos de servicios" },
  { key: "mp_auto", group: "base", label: "Mercado Pago automático", hint: "El turno se confirma solo al pagar" },
  { key: "reagendar", group: "turnos", label: "Cliente reagenda o cancela sola", hint: "Desde el link de su reserva, con plazo y máx. 2 cambios" },
  { key: "semana", group: "turnos", label: "Agenda semanal", hint: "Vista de la semana completa" },
  { key: "espera", group: "turnos", label: "Lista de espera", hint: "Se anota y se le avisa si se libera" },
  { key: "sobreturno", group: "turnos", label: "Turnos extra", hint: "El dueño carga turnos fuera de agenda" },
  { key: "retoque", group: "turnos", label: "Recordatorio de retoque", hint: "Avisa cuándo le toca volver" },
  { key: "clientes", group: "clientas", label: "Ficha de clientes", hint: "Historial, notas y gasto de cada una" },
  { key: "cumple", group: "clientas", label: "Cumpleaños", hint: "Lista de cumpleañeras con saludo" },
  { key: "noshow", group: "clientas", label: "«No vino»", hint: "Marca ausencias y avisa reincidentes" },
  { key: "fidelidad", group: "ventas", label: "Tarjeta de fidelidad", hint: "Sellos por visita y premio" },
  { key: "cupones", group: "ventas", label: "Cupones de descuento", hint: "Códigos con % o monto" },
  { key: "giftcards", group: "ventas", label: "Gift cards", hint: "Tarjetas de regalo" },
  { key: "cobros", group: "ventas", label: "Cobros del día", hint: "Caja diaria por medio de pago" },
  { key: "stats", group: "ventas", label: "Estadísticas", hint: "Ingresos, servicios y clientes top" },
  { key: "diseno", group: "tienda", label: "Diseño libre", hint: "Cualquier color, foto de fondo, ocultar y ordenar secciones, ícono" },
  { key: "trabajos", group: "tienda", label: "Carrusel de trabajos", hint: "Fotos de antes y después" },
  { key: "studio", group: "tienda", label: "Página del studio", hint: "Políticas, preguntas y reseñas" },
  { key: "promo", group: "tienda", label: "Promo emergente", hint: "Cartel de oferta al entrar" },
  { key: "invitados", group: "panel", label: "Equipo con permisos", hint: "Invitar profesionales al panel" },
  { key: "musica", group: "panel", label: "Música", hint: "Playlist de Spotify o YouTube en el panel" },
  { key: "frases", group: "panel", label: "Frase del día", hint: "Motivación al entrar" },
  { key: "soporte", group: "panel", label: "Soporte Mats", hint: "Botón de WhatsApp con Mats" },
  { key: "backups", group: "panel", label: "Copias de seguridad", hint: "Descargar todos los datos" },
  { key: "push", group: "avisos", label: "Avisos push", hint: "Notificación en el celular por cada reserva" },
  { key: "avisos", group: "avisos", label: "Recordatorios por email", hint: "Email a el cliente 24 h antes del turno" },
  { key: "gcal", group: "avisos", label: "Google Calendar", hint: "Los turnos aparecen en su calendario" },
  { key: "academia", group: "academia", label: "Academia y campus", hint: "Cursos online con pago, campus y certificado, con la marca de la tienda" },
  { key: "aca_cuotas", group: "academia", label: "Cursos en cuotas", hint: "Pagar un curso en 2 o 3 cuotas" },
  { key: "aca_examen", group: "academia", label: "Examen y certificado", hint: "Examen final y certificado verificable" },
  { key: "aca_vivo", group: "academia", label: "Clases en vivo", hint: "Agenda de clases por Zoom con reserva de lugar" },
  { key: "aca_comu", group: "academia", label: "Comunidad de estudiantes", hint: "Botón del grupo de WhatsApp en el campus" },
  { key: "aca_ref", group: "academia", label: "Código para recomendar", hint: "Cada estudiante comparte su código de descuento" },
  { key: "aca_kit", group: "academia", label: "Kit de materiales", hint: "Kit en la academia y oferta después de comprar" },
  { key: "aca_mentoria", group: "academia", label: "Mentorías", hint: "Cursos de tipo mentoría individual" },
] as const;

export type FeatureKey = (typeof FEATURES)[number]["key"];

/** Prueba, Gratis (sin vencimiento) y los planes pagos. Nombre y precio los cambia Mats en Panel maestro → Planes (platform_cfg.plan_meta). */
export const PLANS = [
  { key: "free", label: "Prueba" },
  { key: "gratis", label: "Gratis" },
  { key: "solo", label: "Solo" },
  { key: "inicial", label: "Esencial" },
  { key: "pro", label: "Profesional" },
  { key: "academia", label: "Academia" },
  { key: "total", label: "Studio Total" },
] as const;
export const PAID = ["solo", "inicial", "pro", "academia", "total"] as const;

const NO_ACA = FEATURES.filter((f) => f.group !== "academia").map((f) => f.key);
/** Lo que trae cada plan si Mats todavía no lo armó en el panel maestro (Planes). */
export const PLAN_DEFAULTS: Record<string, readonly FeatureKey[]> = {
  free: ["turnero", "fotos", "reagendar", "push", "diseno", "semana", "clientes", "academia"],
  // Sin vencimiento: sus topes se editan en Panel maestro → Planes → Gratis (platform_cfg.gratis).
  gratis: ["turnero", "fotos", "avisos"],
  // Plan de entrada: un solo profesional, turnos online con su marca y recordatorios por email.
  solo: ["turnero", "fotos", "mp_auto", "reagendar", "push", "diseno", "semana", "clientes", "avisos", "cobros"],
  inicial: ["turnero", "fotos", "reagendar", "push", "diseno", "semana", "clientes", "cumple", "cobros", "soporte", "backups", "frases"],
  pro: NO_ACA,
  academia: ["fotos", "mp_auto", "diseno", "soporte", "backups", "push", "academia"],
  total: [...NO_ACA, "academia"],
};

export type PlanInfo = { label?: string; price?: number | null; hint?: string; order?: number; pros?: number; pro_price?: number; bullets?: string[]; max_turnos?: number; extra_off?: boolean; setup_inc?: boolean; max_items?: number; courses?: number; course_price?: number };
export type PlanMeta = Record<string, PlanInfo>;
/** Lista de módulos que usa la tienda: la de la prueba, la de Gratis o la de su plan pago. */
export function planKey(biz: { plan: string; tier?: string | null }) {
  return biz.plan === "free" || biz.plan === "gratis" ? biz.plan : biz.tier || "pro";
}
export function planLabel(key: string, meta?: PlanMeta | null) {
  return meta?.[key]?.label || PLANS.find((p) => p.key === key)?.label || key;
}

/** Interruptores que trae un plan, uno por uno (para el botón "Según el plan"). */
export type PlanMap = Record<string, string[]>;
/** Lista de módulos de un plan: la que armó Mats en «Planes» o, si no, la de fábrica. */
export function planList(plan: string, plans?: PlanMap | null): readonly string[] {
  const own = plans?.[plan];
  return Array.isArray(own) ? own : (PLAN_DEFAULTS[plan] ?? []);
}

export function planFeatures(plan: string, plans?: PlanMap | null) {
  const on = planList(plan, plans);
  return Object.fromEntries(FEATURES.map((f) => [f.key, on.includes(f.key)])) as Record<FeatureKey, boolean>;
}

export function hasFeature(biz: Pick<Business, "plan" | "features" | "tier"> & { plans?: PlanMap | null }, key: FeatureKey) {
  const v = biz.features?.[key];
  if (typeof v === "boolean") return v;
  // Partes de la academia: vienen prendidas; Mats apaga las que no entran en el plan de la tienda.
  if (key.startsWith("aca_")) return true;
  return planList(planKey(biz), biz.plans).includes(key);
}

/** La tienda está activa y no venció su plazo (misma regla que la base: biz_live). */
export function isLive(biz: Pick<Business, "status" | "active_until" | "grace">) {
  return biz.status === "active" && (!biz.active_until || new Date(biz.active_until).getTime() + (biz.grace ?? 0) * 864e5 > Date.now());
}

/** Días que le quedan (null = sin vencimiento; 0 o menos = vencida). */
export function daysLeft(biz: Pick<Business, "active_until">) {
  if (!biz.active_until) return null;
  return Math.ceil((new Date(biz.active_until).getTime() - Date.now()) / 864e5);
}
