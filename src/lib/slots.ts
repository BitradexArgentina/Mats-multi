// Turnero: cálculo de días y horarios libres (portado de Luciana Moyano Studio).
// La base vuelve a validar todo en place_order(); esto es solo para mostrar.
import type { BookingConfig, StaffHours } from "@/types/db";

export type Busy = { s: number; e: number; staff: string | null };

const DEFAULTS = { step: 30, dep: 30, hold: 24, lead: 2, ahead: 30 };

export function cfg(c: BookingConfig) {
  return {
    step: Math.max(5, Number(c.step ?? DEFAULTS.step)),
    dep: Math.min(100, Math.max(0, Number(c.dep ?? DEFAULTS.dep))),
    hold: Number(c.hold ?? DEFAULTS.hold),
    lead: Number(c.lead ?? DEFAULTS.lead),
    ahead: Math.min(120, Math.max(1, Number(c.ahead ?? DEFAULTS.ahead))),
    days: c.days ?? {},
    off: c.off ?? [],
  };
}

/** Diferencia en minutos entre la zona horaria y UTC en ese instante (Buenos Aires = -180). */
export function tzOffset(utcMs: number, tz: string): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" })
    .formatToParts(new Date(utcMs))
    .find((p) => p.type === "timeZoneName")?.value;
  const m = name?.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  if (!m) return 0;
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0));
}

/** "AAAA-MM-DD" del instante en la zona del negocio. */
export function dayKey(utcMs: number, tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(utcMs));
}

/** Instante UTC de un día local + minutos desde medianoche. */
export function zonedMs(key: string, minutes: number, tz: string): number {
  const [y, mo, d] = key.split("-").map(Number);
  const guess = Date.UTC(y, mo - 1, d, 0, minutes);
  return guess - tzOffset(guess, tz) * 60000;
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};

export const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Días que se muestran en el turnero, desde hoy. */
export function visibleDays(c: BookingConfig, tz: string, now = Date.now()): string[] {
  const { ahead } = cfg(c);
  const out: string[] = [];
  for (let i = 0; i <= ahead; i++) out.push(dayKey(now + i * 864e5, tz));
  return [...new Set(out)];
}

/** Horarios libres (minutos desde medianoche) de un día para un servicio. */
export function freeSlots(opts: {
  config: BookingConfig;
  tz: string;
  key: string;
  duration: number;
  busy: Busy[];
  staff?: string | null;
  /** Horario propio del profesional (si tiene, reemplaza los días de la tienda). */
  hours?: StaffHours | null;
  now?: number;
}): number[] {
  const c = cfg(opts.config);
  const now = opts.now ?? Date.now();
  const [y, mo, d] = opts.key.split("-").map(Number);
  const dow = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  const own = opts.hours?.days && typeof opts.hours.days === "object" ? opts.hours.days : null;
  const day = (own ?? c.days)[String(dow) as keyof typeof c.days];
  if (!day || !day.on || c.off.includes(opts.key) || opts.hours?.off?.includes(opts.key)) return [];

  const from = toMin(day.from);
  const to = toMin(day.to);
  const min = now + c.lead * 36e5;
  const staff = opts.staff ?? null;
  // Misma regla que la base (bk_guard): sin profesional choca con todos; distintos profesionales conviven.
  const occ = opts.busy.filter((b) => staff == null || b.staff == null || b.staff === staff);

  const out: number[] = [];
  for (let m = from; m + opts.duration <= to; m += c.step) {
    const s = zonedMs(opts.key, m, opts.tz);
    const e = s + opts.duration * 60000;
    if (s < min) continue;
    if (occ.some((b) => s < b.e && e > b.s)) continue;
    out.push(m);
  }
  return out;
}

export function deposit(price: number, pct: number) {
  return Math.ceil((price * pct) / 100);
}

const DAYS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DAYS_LONG = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MONTHS_LONG = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export function dayParts(key: string) {
  const [y, mo, d] = key.split("-").map(Number);
  const dow = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  return { dow: DAYS.at(dow)!, day: d, month: MONTHS.at(mo - 1)! };
}

export function longDay(key: string) {
  const [y, mo, d] = key.split("-").map(Number);
  const dow = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  const s = `${DAYS_LONG.at(dow)} ${d} de ${MONTHS_LONG.at(mo - 1)}`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "Martes 10 de marzo · 10:00 a 11:00 h" */
export function whenLabel(startIso: string, duration: number, tz: string) {
  const s = Date.parse(startIso);
  const key = dayKey(s, tz);
  const m = Math.round((s - zonedMs(key, 0, tz)) / 60000);
  return `${longDay(key)} · ${hm(m)} a ${hm(m + duration)} h`;
}

/** Versión corta para renglones: { day: "Mié 9 dic", time: "13:30 a 15:00 h" }. */
export function whenShort(startIso: string, duration: number, tz: string) {
  const s = Date.parse(startIso);
  const key = dayKey(s, tz);
  const m = Math.round((s - zonedMs(key, 0, tz)) / 60000);
  const parts = new Intl.DateTimeFormat("es-AR", { timeZone: tz, weekday: "short", day: "numeric", month: "short" }).formatToParts(new Date(s));
  const get = (t: string) => (parts.find((p) => p.type === t)?.value ?? "").replace(".", "");
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  return { day: `${cap(get("weekday"))} ${get("day")} ${get("month")}`, time: `${hm(m)} a ${hm(m + duration)} h` };
}

/** Hora actual (los Server Components se renderizan en cada visita). */
export const nowMs = () => Date.now();
