/**
 * Reglas de la tienda armadas con toques: con las respuestas del dueño y los datos de la tienda
 * se redactan la política de turnos (se ve al pagar), las políticas del local y 6 preguntas frecuentes.
 * Son plantillas fijas: nunca dicen algo que el dueño no eligió ni inventan datos.
 */
import type { DaySchedule } from "@/types/db";

export type DepFate = "pierde" | "favor" | "devuelve";
export type NoShow = "pierde" | "sena" | "nada";
export type Company = "si" | "no" | "menores";
export type RestPay = "efectivo" | "transferencia" | "mp" | "tarjeta";

export type RulesAnswers = {
  /** % de seña (0 = sin seña). */
  dep: number;
  /** Horas de anticipación para cambiar o cancelar. */
  hours: number;
  /** El cliente puede cambiar o cancelar solo desde el link de su turno. */
  self: boolean;
  depFate: DepFate;
  /** Días para usar la seña a favor. */
  favorDays: number;
  /** Minutos de tolerancia (0 = sin tolerancia). */
  late: number;
  noshow: NoShow;
  company: Company;
  rest: RestPay[];
  /** Respuestas escritas por el dueño: reemplazan la frase armada de esa pregunta. */
  custom?: Partial<Record<CustomKey, string>>;
};

export type CustomKey = "dep" | "change" | "fate" | "late" | "noshow" | "company" | "rest";

export type RulesContext = {
  name: string;
  address?: string;
  days?: Partial<Record<string, DaySchedule>>;
  transfer?: boolean;
  mp?: boolean;
  /** El negocio toma turnos (si no, las reglas hablan de pedidos). */
  services?: boolean;
};

/** Seña escrita por el dueño → % para el cobro online (null = no se entiende un %, queda la opción elegida). */
export function depOf(t: string | undefined): number | null {
  if (!t) return null;
  const s = t.toLowerCase();
  if (/sin seña|no (pedimos|cobramos|hay|se pide|se cobra)[^.]*seña/.test(s)) return 0;
  const m = s.match(/(\d{1,3})\s*%/);
  return m && Number(m[1]) <= 100 ? Number(m[1]) : null;
}

export const DEFAULT_ANSWERS: RulesAnswers = { dep: 30, hours: 24, self: true, depFate: "favor", favorDays: 30, late: 15, noshow: "pierde", company: "menores", rest: ["efectivo", "transferencia"] };

const PAY_LABEL: Record<RestPay, string> = { efectivo: "efectivo", transferencia: "transferencia", mp: "Mercado Pago", tarjeta: "tarjeta" };
const DAY_NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const list = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);
const hh = (t: string) => (t.endsWith(":00") ? String(Number(t.slice(0, 2))) : `${Number(t.slice(0, 2))}:${t.slice(3)}`);
const hoursTxt = (h: number) => (h % 24 === 0 && h >= 48 ? `${h / 24} días` : `${h} horas`);

/** «Lunes a viernes de 9 a 18 h y sábado de 9 a 13 h» a partir del horario del turnero. Vacío si no hay horario. */
export function scheduleText(days?: Partial<Record<string, DaySchedule>>): string {
  if (!days) return "";
  // La semana arranca el lunes.
  const order = [1, 2, 3, 4, 5, 6, 0];
  const groups: { from: number; to: number; h: string }[] = [];
  for (const d of order) {
    const s = days[String(d)];
    if (!s?.on) continue;
    const h = `de ${hh(s.from)} a ${hh(s.to)} h`;
    const last = groups[groups.length - 1];
    if (last && last.h === h && order.indexOf(last.to) === order.indexOf(d) - 1) last.to = d;
    else groups.push({ from: d, to: d, h });
  }
  const parts = groups.map((g) => {
    const span = g.from === g.to ? DAY_NAMES[g.from] : order.indexOf(g.to) - order.indexOf(g.from) === 1 ? `${DAY_NAMES[g.from]} y ${DAY_NAMES[g.to]}` : `${DAY_NAMES[g.from]} a ${DAY_NAMES[g.to]}`;
    return `${span} ${g.h}`;
  });
  const t = list(parts);
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "";
}

function pieces(a: RulesAnswers) {
  const h = hoursTxt(a.hours);
  const dep = a.dep > 0;
  const sena = dep ? `Para confirmar tu turno se abona una seña del ${a.dep}% del valor del servicio.` : "Los turnos se reservan sin seña.";
  const change = `Podés cambiar o cancelar tu turno hasta ${h} antes${a.self ? ", desde el link de tu turno o por WhatsApp" : " avisando por WhatsApp"}.`;
  const fate = !dep
    ? ""
    : a.depFate === "devuelve"
      ? `Si avisás con al menos ${h} de anticipación, te devolvemos la seña. Con menos aviso, la seña no se devuelve.`
      : a.depFate === "favor"
        ? `Si avisás con al menos ${h} de anticipación, la seña queda a tu favor para un nuevo turno dentro de los ${a.favorDays} días. Con menos aviso, la seña no se devuelve.`
        : "La seña no se devuelve si cancelás, pero podés cambiar el turno dentro del plazo.";
  const late = a.late > 0 ? `Hay una tolerancia de ${a.late} minutos. Pasado ese tiempo, el turno puede acortarse o reprogramarse según la agenda.` : "Te pedimos llegar puntual: los turnos se atienden en el horario reservado.";
  const noshow =
    a.noshow === "pierde" && dep
      ? "Si no venís y no avisaste, se pierde la seña."
      : a.noshow === "sena"
        ? "Si no venís y no avisaste, para reservar de nuevo vas a tener que abonar una seña."
        : a.noshow === "pierde"
          ? "Si no venís y no avisaste, te pedimos que nos escribas para reprogramar."
          : "";
  const company = a.company === "no" ? "Para cuidar la atención de todos, te pedimos venir sin acompañantes." : a.company === "menores" ? "Los menores de edad se atienden solo con un adulto responsable." : "Podés venir con un acompañante.";
  const rest = a.rest.length ? `${dep ? "El resto" : "El servicio"} se abona en el local con ${list(a.rest.map((r) => PAY_LABEL[r]))}.` : "";
  const c = a.custom ?? {};
  const own = (k: CustomKey, def: string) => {
    const t = (c[k] ?? "").trim().replace(/\s+/g, " ").slice(0, 300);
    return t ? (/[.!?]$/.test(t) ? t : `${t}.`) : def;
  };
  return { sena: own("dep", sena), change: own("change", change), fate: dep || c.fate ? own("fate", fate) : "", late: own("late", late), noshow: own("noshow", noshow), company: own("company", company), rest: own("rest", rest) };
}

/** Política de turnos (se muestra al reservar y pagar). Máximo 1000 caracteres. */
export function buildPolicy(a: RulesAnswers): string {
  const p = pieces(a);
  return [p.sena, p.change, p.fate, p.late, p.noshow, p.company, p.rest]
    .filter(Boolean)
    .map((x) => `• ${x}`)
    .join("\n")
    .slice(0, 1000);
}

/** Políticas y condiciones del local (sección de la tienda). Máximo 1200 caracteres. */
export function buildPolicies(a: RulesAnswers, ctx: RulesContext): string {
  const p = pieces(a);
  const blocks: [string, string[]][] = [
    ["Reservas", [p.sena]],
    ["Cambios y cancelaciones", [p.change, p.fate]],
    ["Puntualidad y ausencias", [p.late, p.noshow]],
    ["Pagos", [p.rest]],
    ["Acompañantes", [p.company]],
  ];
  const intro = `Estas son las condiciones de ${ctx.name || "la tienda"} para que tu experiencia sea la mejor.`;
  return [intro, ...blocks.filter(([, xs]) => xs.some(Boolean)).map(([t, xs]) => `${t}: ${xs.filter(Boolean).join(" ")}`)].join("\n\n").slice(0, 1200);
}

/** 6 preguntas frecuentes con datos reales de la tienda (lo que no está, no se menciona). */
export function buildFaq(a: RulesAnswers, ctx: RulesContext): { q: string; a: string }[] {
  const p = pieces(a);
  const online = [ctx.transfer ? "transferencia" : "", ctx.mp ? "Mercado Pago" : ""].filter(Boolean);
  const pay = [
    a.dep > 0 && online.length ? `La seña se paga online con ${list(online)}.` : "",
    a.rest.length ? `${a.dep > 0 ? "El resto" : "El servicio"} se abona en el local con ${list(a.rest.map((r) => PAY_LABEL[r]))}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const sched = scheduleText(ctx.days);
  const where = [ctx.address ? `Estamos en ${ctx.address}.` : "", sched ? `Atendemos ${sched.charAt(0).toLowerCase() + sched.slice(1)}.` : ""].filter(Boolean).join(" ");
  const faq: { q: string; a: string }[] = [
    { q: "¿Cómo reservo un turno?", a: `Elegís el servicio, el día y el horario en esta página y confirmás tu reserva${a.dep > 0 ? (a.custom?.dep ? " abonando la seña" : ` abonando la seña del ${a.dep}%`) : ""}. Al terminar te queda el link de tu turno.` },
    { q: "¿Hay que dejar seña?", a: a.dep > 0 ? `${p.sena} ${p.fate}`.trim() : p.sena },
    { q: "¿Puedo cambiar o cancelar mi turno?", a: p.change },
    { q: "¿Qué pasa si llego tarde?", a: p.late },
    ...(pay ? [{ q: "¿Qué medios de pago aceptan?", a: pay }] : []),
    ...(where ? [{ q: "¿Dónde están y qué horarios tienen?", a: where }] : []),
    { q: "¿Puedo ir acompañado?", a: p.company },
    ...(p.noshow ? [{ q: "¿Qué pasa si no puedo ir y no aviso?", a: p.noshow }] : []),
  ];
  return faq.slice(0, 6).map((x) => ({ q: x.q.slice(0, 120), a: x.a.slice(0, 400) }));
}
