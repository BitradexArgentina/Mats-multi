import type { Business } from "@/types/db";

/** Grupos de interruptores del panel maestro. */
export const FEATURE_GROUPS = [
  { key: "base", label: "Básico" },
  { key: "turnos", label: "Turnos" },
  { key: "clientas", label: "Clientas" },
  { key: "ventas", label: "Ventas y fidelidad" },
  { key: "tienda", label: "Tienda" },
  { key: "panel", label: "Panel del dueño" },
  { key: "avisos", label: "Avisos y calendario" },
] as const;

/** Servicios que Mats prende o apaga por tienda desde el panel maestro. soon = se está construyendo. */
export const FEATURES = [
  { key: "turnero", group: "base", label: "Turnero", hint: "Reservas de turnos online" },
  { key: "fotos", group: "base", label: "Subir fotos", hint: "Logo, banner y fotos de servicios" },
  { key: "mp_auto", group: "base", label: "Mercado Pago automático", hint: "El turno se confirma solo al pagar", soon: true },
  { key: "reagendar", group: "turnos", label: "Clienta reagenda o cancela sola", hint: "Desde el link de su reserva, con plazo y máx. 2 cambios" },
  { key: "semana", group: "turnos", label: "Agenda semanal", hint: "Vista de la semana completa", soon: true },
  { key: "espera", group: "turnos", label: "Lista de espera", hint: "Se anota y se le avisa si se libera", soon: true },
  { key: "sobreturno", group: "turnos", label: "Sobreturnos", hint: "El dueño carga turnos fuera de agenda", soon: true },
  { key: "retoque", group: "turnos", label: "Recordatorio de retoque", hint: "Avisa cuándo le toca volver", soon: true },
  { key: "clientes", group: "clientas", label: "Ficha de clientas", hint: "Historial, notas y gasto de cada una", soon: true },
  { key: "cumple", group: "clientas", label: "Cumpleaños", hint: "Lista de cumpleañeras con saludo", soon: true },
  { key: "noshow", group: "clientas", label: "«No vino»", hint: "Marca ausencias y avisa reincidentes", soon: true },
  { key: "fidelidad", group: "ventas", label: "Tarjeta de fidelidad", hint: "Sellos por visita y premio", soon: true },
  { key: "cupones", group: "ventas", label: "Cupones de descuento", hint: "Códigos con % o monto", soon: true },
  { key: "giftcards", group: "ventas", label: "Gift cards", hint: "Tarjetas de regalo", soon: true },
  { key: "cobros", group: "ventas", label: "Cobros del día", hint: "Caja diaria por medio de pago", soon: true },
  { key: "stats", group: "ventas", label: "Estadísticas", hint: "Ingresos, servicios y clientas top", soon: true },
  { key: "trabajos", group: "tienda", label: "Carrusel de trabajos", hint: "Fotos de antes y después", soon: true },
  { key: "studio", group: "tienda", label: "Página del studio", hint: "Políticas, preguntas y reseñas", soon: true },
  { key: "promo", group: "tienda", label: "Promo emergente", hint: "Cartel de oferta al entrar", soon: true },
  { key: "invitados", group: "panel", label: "Equipo con permisos", hint: "Invitar profesionales al panel", soon: true },
  { key: "musica", group: "panel", label: "Música", hint: "Radio para el local en el panel", soon: true },
  { key: "frases", group: "panel", label: "Frase del día", hint: "Motivación al entrar", soon: true },
  { key: "soporte", group: "panel", label: "Soporte Mats", hint: "Botón de WhatsApp con Mats", soon: true },
  { key: "backups", group: "panel", label: "Copias de seguridad", hint: "Descargar todos los datos", soon: true },
  { key: "push", group: "avisos", label: "Avisos push", hint: "Notificación en el celular por cada reserva" },
  { key: "avisos", group: "avisos", label: "Recordatorios por email", hint: "Recordatorio automático a la clienta", soon: true },
  { key: "gcal", group: "avisos", label: "Google Calendar", hint: "Los turnos aparecen en su calendario", soon: true },
] as const;

export type FeatureKey = (typeof FEATURES)[number]["key"];

export const PLANS = [
  { key: "free", label: "Prueba" },
  { key: "pro", label: "Pro" },
] as const;

/** Lo que trae cada plan si no se tocó el interruptor. */
const PLAN_DEFAULTS: Record<string, readonly FeatureKey[]> = {
  free: ["turnero", "fotos", "reagendar", "push"],
  pro: FEATURES.map((f) => f.key),
};

/** Interruptores que trae un plan, uno por uno (para el botón "Según el plan"). */
export function planFeatures(plan: string) {
  const on = PLAN_DEFAULTS[plan] ?? [];
  return Object.fromEntries(FEATURES.map((f) => [f.key, on.includes(f.key)])) as Record<FeatureKey, boolean>;
}

export function hasFeature(biz: Pick<Business, "plan" | "features">, key: FeatureKey) {
  const v = biz.features?.[key];
  return typeof v === "boolean" ? v : (PLAN_DEFAULTS[biz.plan] ?? []).includes(key);
}

/** La tienda está activa y no venció su plazo (misma regla que la base: biz_live). */
export function isLive(biz: Pick<Business, "status" | "active_until">) {
  return biz.status === "active" && (!biz.active_until || new Date(biz.active_until).getTime() > Date.now());
}

/** Días que le quedan (null = sin vencimiento; 0 o menos = vencida). */
export function daysLeft(biz: Pick<Business, "active_until">) {
  if (!biz.active_until) return null;
  return Math.ceil((new Date(biz.active_until).getTime() - Date.now()) / 864e5);
}
