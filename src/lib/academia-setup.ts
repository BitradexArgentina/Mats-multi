/**
 * «Armá tu academia en minutos»: con las respuestas del dueño se arma la portada de la academia
 * (los mismos campos que Panel → Sitio). La IA solo redacta la frase, «Sobre nosotros» y las áreas;
 * números, beneficios, pasos y preguntas salen de las respuestas (nunca se inventan datos).
 */

export type AcaAnswers = {
  /** Qué enseña, ej. «alisado y colorimetría». */
  teach: string;
  /** Quién enseña (persona o equipo). Opcional. */
  teacher: string;
  years: number | null;
  students: number | null;
  modo: "online" | "presencial" | "ambas";
  level: "cero" | "experiencia" | "ambos";
  cert: boolean;
  vivo: boolean;
  apoyo: boolean;
  material: boolean;
  /** Meses de acceso al campus. */
  meses: number;
  /** % de seña para reservar (0 = se paga el total). */
  senia: number;
  /** Nota para aprobar el examen (si da certificado). */
  passPct: number;
  /** Respuestas escritas por el dueño (reemplazan la respuesta armada de esa pregunta). */
  custom?: Partial<Record<AcaCustom, string>>;
};

export type AcaCustom = "level" | "access" | "pay" | "cert" | "extra";

/** Meses de acceso a partir de lo que escribió el dueño («30 días» → 1, «6 meses» → 6, «1 año» → 12). null si no se entiende. */
export function monthsOf(t: string): number | null {
  const m = t.toLowerCase().match(/(\d+)\s*(d[ií]as?|semanas?|mes(es)?|años?)/);
  if (!m) return null;
  const n = Number(m[1]);
  const u = m[2];
  const v = u.startsWith("d") ? Math.ceil(n / 30) : u.startsWith("s") ? Math.ceil(n / 4) : u.startsWith("a") ? n * 12 : n;
  return Math.min(60, Math.max(1, v));
}

/** Acceso de UN curso escrito con palabras del dueño → regla del campus ({u:"d"|"m"|"y"|"c"|"none", n}). null = usar la regla general. */
export type CourseAccess = { u: "d" | "m" | "y" | "c" | "none"; n?: number };
export function accessOf(t: string): CourseAccess | null {
  const s = t.toLowerCase();
  if (/sin vencimiento|de por vida|para siempre|ilimitad/.test(s)) return { u: "none" };
  const m = s.match(/(\d+)\s*(d[ií]as?|semanas?|mes(es)?|años?|clases?|encuentros?|sesiones?)/);
  if (!m) return null;
  const n = Math.min(999, Math.max(1, Number(m[1])));
  const u = m[2];
  if (u.startsWith("d")) return { u: "d", n };
  if (u.startsWith("sem")) return { u: "d", n: Math.min(999, n * 7) };
  if (u.startsWith("m")) return { u: "m", n };
  if (u.startsWith("a")) return { u: "y", n };
  return { u: "c", n };
}
export function accessLabel(a: CourseAccess | null, general: string): string {
  if (!a) return `Regla general (${general})`;
  if (a.u === "none") return "Sin vencimiento";
  const w = { d: ["día", "días"], m: ["mes", "meses"], y: ["año", "años"], c: ["clase", "clases"] }[a.u];
  return `${a.n} ${a.n === 1 ? w[0] : w[1]}${a.u === "c" ? " (no vence por fecha)" : ""}`;
}

export type AcaCtx = { name: string; transfer?: boolean; mp?: boolean; addr?: string };

export type AcaWriting = { q: string; about: string; areas: string; trust: string };

/** Campos de D.site que arma este asistente (los demás quedan como estaban). */
export type AcaSite = { kick: string; t1: string; acc: string; q: string; about: string; tv: string; areas: string; bens: string; tiles: string; steps: string; nums: string; faqs: string; trust: string };

export const ACA_DEFAULTS: AcaAnswers = { teach: "", teacher: "", years: null, students: null, modo: "online", level: "cero", cert: true, vivo: false, apoyo: true, material: true, meses: 12, senia: 30, passPct: 70 };

const list = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);
const up = (s: string) => s.toLocaleUpperCase("es-AR");

export const writingPrompt = (a: AcaAnswers, ctx: AcaCtx) => `Sos redactor de academias online de Argentina. Escribí textos para la web de la academia de «${ctx.name}».
Datos (usá SOLO estos, no inventes otros):
- Enseña: ${a.teach}
${a.teacher ? `- Enseña: ${a.teacher}\n` : ""}${a.years ? `- Años de experiencia: ${a.years}\n` : ""}- Modalidad: ${a.modo === "ambas" ? "online y presencial" : a.modo}
- Nivel: ${a.level === "cero" ? "desde cero" : a.level === "experiencia" ? "para quienes ya tienen experiencia" : "desde cero y para quienes quieren perfeccionarse"}
${a.cert ? "- Da certificado\n" : ""}${a.custom?.extra ? `- También: ${a.custom.extra}\n` : ""}${a.vivo ? "- Tiene clases en vivo\n" : ""}${a.apoyo ? "- Acompañamiento por WhatsApp\n" : ""}${a.material ? "- Material descargable\n" : ""}
Respondé SOLO con este formato:
FRASE: <frase de venta de hasta 70 caracteres, con «vos»>
SOBRE: <3 oraciones para «Sobre nosotros»: qué enseñan, cómo enseñan y qué logra quien estudia; en primera persona del plural>
CONFIANZA: <frase corta de hasta 60 caracteres>
AREA: <emoji> | <título de 2 a 4 palabras> | <texto de hasta 70 caracteres>
(4 renglones AREA: los temas o formatos principales de lo que enseña)
Reglas: voseo («aprendé», «vas a lograr»), lenguaje neutro («estudiantes»), sin números, sin precios, sin promesas de ingresos ni de resultados garantizados, sin nombres de marcas.`;

/** Lee la respuesta de la IA. Lo que falte queda vacío. */
export function parseWriting(raw: string): AcaWriting {
  const t = raw.replace(/\r/g, "").replace(/\*\*/g, "");
  const get = (k: string) => (t.match(new RegExp(`${k}:\\s*(.+)`, "i"))?.[1] ?? "").trim();
  const areas = [...t.matchAll(/AREA:\s*(.+)/gi)]
    .map((m) => m[1].split("|").map((x) => x.trim()))
    .filter((p) => p.length >= 3 && p[1])
    .slice(0, 6)
    .map((p) => `${p[0].slice(0, 4)}|${p[1].slice(0, 40)}|${p.slice(2).join(" ").slice(0, 90)}`)
    .join("\n");
  return { q: get("FRASE").slice(0, 90), about: get("SOBRE").slice(0, 600), trust: get("CONFIANZA").slice(0, 80), areas };
}

/** Portada completa: lo fijo sale de las respuestas; lo redactado, de la IA (ya revisado por el dueño). */
export function buildSite(a: AcaAnswers, ctx: AcaCtx, w: AcaWriting): AcaSite {
  const online = a.modo !== "presencial";
  const bens = [
    online ? "Clases grabadas que ves cuando quieras" : "",
    a.modo !== "online" ? "Práctica presencial guiada" : "",
    a.material ? "Material para descargar" : "",
    a.vivo ? "Clases en vivo para resolver dudas" : "",
    a.apoyo ? "Acompañamiento directo por WhatsApp" : "",
    a.cert ? "Certificado digital al finalizar" : "",
    online ? "Acceso desde celular, tablet o computadora" : "",
    ...(a.custom?.extra ?? "").split(/\n|,/).map((x) => x.trim()).filter((x) => x.length > 2),
  ].filter(Boolean);
  const tiles = [
    online ? "🎬|Clases grabadas|Aprendé a tu ritmo" : "🤝|Presencial|Práctica guiada",
    a.vivo ? "🎥|En vivo|Clases y dudas en vivo" : a.material ? "📚|Material|Guías para practicar" : "",
    a.cert ? "🏅|Certificado|Con código verificable" : "",
    a.apoyo ? "💬|Acompañamiento|Consultas por WhatsApp" : "",
  ].filter(Boolean);
  const pays = [ctx.mp ? "Mercado Pago" : "", ctx.transfer ? "transferencia" : ""].filter(Boolean);
  const steps = [
    "Elegí tu curso|Mirá todo el detalle antes de inscribirte",
    `${a.senia ? "Reservá tu lugar" : "Inscribite"}|${pays.length ? `Pagá con ${list(pays)}` : "Pagá online"}`,
    "Verificamos tu pago|Te llega tu usuario y clave",
    online ? "Entrá al campus|Clases y material en tu celular" : "Empezá a cursar|Te esperamos en la fecha de tu curso",
  ];
  const nums = [a.students ? `${a.students}|Estudiantes formados` : "", a.years ? `${a.years}|Años de experiencia` : ""].filter(Boolean);
  const faqs = [
    `¿Necesito experiencia previa?|${a.level === "cero" ? "No, empezamos desde cero." : a.level === "experiencia" ? "Sí, los cursos están pensados para quienes ya tienen experiencia." : "No hace falta: hay cursos desde cero y otros para perfeccionarte."}`,
    pays.length ? `¿Cómo pago?|Con ${list(pays)}.${a.senia ? ` Podés reservar tu lugar con una seña del ${a.senia}% y abonar el resto después.` : ""}` : "",
    online ? `¿Cuándo entro al campus?|Apenas verificamos tu pago te llega tu usuario y una clave para entrar.` : "",
    online ? `¿Por cuánto tiempo tengo acceso?|Tenés acceso al campus durante ${a.meses} meses desde tu inscripción.` : "",
    a.cert ? `¿Entregan certificado?|Sí, un certificado digital con código verificable${a.passPct ? ` al aprobar el examen final con ${a.passPct}% o más` : " al finalizar"}.` : "",
    a.vivo ? "¿Hay clases en vivo?|Sí, además de las clases grabadas hay encuentros en vivo para resolver dudas." : "",
    online ? "¿Puedo cambiar mi mail y contraseña?|Sí, desde Mi cuenta en el campus, cuando quieras." : "",
  ].filter(Boolean);
  // Respuestas escritas por el dueño: reemplazan la respuesta armada.
  const own = (k: AcaCustom, q: string) => {
    const t = (a.custom?.[k] ?? "").trim().replace(/\s+/g, " ").replace(/\|/g, "/").slice(0, 300);
    if (!t) return;
    const i = faqs.findIndex((f) => f.startsWith(q));
    const line = `${q}|${/[.!?]$/.test(t) ? t : `${t}.`}`;
    if (i >= 0) faqs[i] = line;
    else faqs.push(line);
  };
  own("level", "¿Necesito experiencia previa?");
  own("pay", "¿Cómo pago?");
  own("access", "¿Por cuánto tiempo tengo acceso?");
  own("cert", "¿Entregan certificado?");
  const name = ctx.name.trim();
  return {
    kick: up(`Academia ${name}`).slice(0, 60),
    t1: `Aprendé ${a.teach.trim()}`.slice(0, 60),
    acc: `con ${a.teacher.trim() || name}`.slice(0, 60),
    q: w.q,
    about: w.about,
    tv: up([online ? "Formación online" : "Formación presencial", a.modo === "ambas" ? "Presencial" : "", a.cert ? "Certificado" : "", a.vivo ? "Clases en vivo" : "", name].filter(Boolean).join(" • ")).slice(0, 140),
    areas: w.areas,
    bens: bens.join("\n"),
    tiles: tiles.join("\n"),
    steps: steps.join("\n"),
    nums: nums.join("\n"),
    faqs: faqs.slice(0, 7).join("\n"),
    trust: w.trust,
  };
}
