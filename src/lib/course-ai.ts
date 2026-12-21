/**
 * «Armar un curso desde el programa»: la IA lee el programa (fotos o texto pegado) y arma el curso
 * con el formato de la academia: datos, qué vas a aprender, para quién es, temario por módulos con sus clases
 * y preguntas frecuentes. Lo que el programa no dice queda vacío (nunca se inventan precios, fechas ni certificados).
 */

export const READER = "@cf/mistralai/mistral-small-3.1-24b-instruct";

export const TRANSCRIBE = "Transcribí TODO el texto de esta imagen tal cual está, renglón por renglón, respetando títulos, números y viñetas. No agregues nada ni expliques.";

export const coursePrompt = (text: string, store: string) => `Sos experto en armar cursos online para academias de Argentina. Este es el programa de un curso de «${store}»:
"""
${text.slice(0, 12000)}
"""
Si ese texto NO es el programa, temario o folleto de un curso o capacitación (por ejemplo, una lista de precios de servicios, un menú, horarios de atención o promociones), respondé SOLO: NO_ES_PROGRAMA
Si es un curso, armalo respondiendo SOLO con este formato (cada etiqueta en su renglón):
TITULO: <nombre del curso, como figura>
SUBTITULO: <frase corta de venta de hasta 90 caracteres, con «vos»>
MODALIDAD: <online, presencial o ->
PRECIO: <número sin puntos, solo si está escrito; si no, ->
DURACION: <como figura, ej. 8 semanas; si no, ->
FECHAS: <días, horarios o lugar si figuran; si no, ->
DESCRIPCION: <2 o 3 oraciones con «vos» sobre de qué se trata y qué vas a lograr>
APRENDER:
- <4 a 8 puntos de lo que vas a aprender>
PARA:
- <2 a 4 puntos de para quién es>
MODULO: <nombre del módulo> | <resumen de 1 oración>
- <título de cada clase del módulo>
(repetí MODULO para cada módulo, en orden)
PREGUNTAS:
- <pregunta> | <respuesta>

Reglas:
- Usá SOLO lo que dice el programa. No inventes precios, fechas, certificados, bonos, cupos ni nombres de docentes.
- Si el programa no separa módulos, agrupá las clases en módulos lógicos y ponelos en orden.
- Si una clase no tiene título claro, usá el tema que trata.
- PREGUNTAS: 3 a 5 preguntas que un interesado haría, respondidas SOLO con datos del programa (modalidad, duración, temario, para quién es). Si una respuesta no está en el programa, no pongas esa pregunta.
- Voseo siempre: «vas a aprender», «sumá», «lográ» (nunca «aprenderás» ni «vos aprenderás»). Sin promesas de ingresos ni de resultados.
- Respuestas de PREGUNTAS en oraciones completas y claras (ej.: «Es presencial, en 2 jornadas: sábado y domingo de 10 a 17 h.»).
- Lenguaje neutro e inclusivo: «estudiantes», nunca «alumnas» ni «alumnos».`;

export type CourseDraft = {
  t: string;
  sub: string;
  tipo: "online" | "presencial";
  price: number;
  dur: string;
  dates: string;
  desc: string;
  learn: string[];
  who: string[];
  mods: { t: string; sum: string; lessons: string[] }[];
  faqs: { q: string; a: string }[];
};

const val = (s: string) => {
  const v = s.replace(/\*\*/g, "").trim();
  return v === "-" || /^(no (figura|especifica|indica)|n\/a)/i.test(v) ? "" : v;
};

/** Convierte la respuesta en el borrador del curso. Tolera viñetas variadas y negritas. */
export function parseCourse(raw: string): CourseDraft {
  const d: CourseDraft = { t: "", sub: "", tipo: "online", price: 0, dur: "", dates: "", desc: "", learn: [], who: [], mods: [], faqs: [] };
  let sec: "" | "learn" | "who" | "mod" | "faq" = "";
  for (const line0 of raw.replace(/\r/g, "").split("\n")) {
    const line = line0.replace(/\*\*/g, "").trim();
    if (!line) continue;
    const tag = line.match(/^([A-ZÁÉÍÓÚÑ]+)\s*:\s*(.*)$/);
    const item = line.match(/^(?:[-•·*]|\d+[.)])\s*(?:Clase\s*\d*\s*[:.-]\s*)?(.+)$/i);
    if (tag) {
      const [, k, v] = tag;
      const key = k.normalize("NFD").replace(/[̀-ͯ]/g, "");
      sec = "";
      if (key === "TITULO") d.t = val(v).slice(0, 120);
      else if (key === "SUBTITULO") d.sub = val(v).slice(0, 120);
      else if (key === "MODALIDAD") d.tipo = /presencial/i.test(v) ? "presencial" : "online";
      else if (key === "PRECIO") d.price = Number(val(v).replace(/\D/g, "")) || 0;
      else if (key === "DURACION") d.dur = val(v).slice(0, 60);
      else if (key === "FECHAS") d.dates = val(v).slice(0, 300);
      else if (key === "DESCRIPCION") d.desc = val(v).slice(0, 1200);
      else if (key === "APRENDER") sec = "learn";
      else if (key === "PARA") sec = "who";
      else if (key === "PREGUNTAS") sec = "faq";
      else if (key === "MODULO") {
        const [t, ...rest] = val(v).split("|");
        d.mods.push({ t: (t ?? "").trim().slice(0, 80) || `Módulo ${d.mods.length + 1}`, sum: rest.join("|").trim().slice(0, 300), lessons: [] });
        sec = "mod";
      }
      continue;
    }
    if (!item) continue;
    const x = item[1].trim();
    if (sec === "learn") d.learn.push(x.slice(0, 160));
    else if (sec === "who") d.who.push(x.slice(0, 160));
    else if (sec === "mod") d.mods[d.mods.length - 1]?.lessons.push(x.slice(0, 140));
    else if (sec === "faq") {
      const [q, ...a] = x.split("|");
      if (q?.trim() && a.join("|").trim()) d.faqs.push({ q: q.trim().slice(0, 140), a: a.join("|").trim().slice(0, 400) });
    }
  }
  d.learn = d.learn.slice(0, 10);
  d.who = d.who.slice(0, 6);
  d.mods = d.mods.slice(0, 20).map((m) => ({ ...m, lessons: m.lessons.slice(0, 40) }));
  d.faqs = d.faqs.slice(0, 6);
  return d;
}

/**
 * Filtro previo (sin IA): una lista de precios de servicios no es un programa.
 * Es lista si casi todos los renglones con texto terminan en un precio y no aparece nada de curso.
 */
export function looksLikeProgram(text: string): boolean {
  const t = text.toLowerCase();
  if (/(m[oó]dulo|temario|programa|clase \d|clases|unidad \d|capacitaci[oó]n|curso|taller|formaci[oó]n|certificad|aprender[aá]s|vas a aprender|contenidos)/.test(t)) return true;
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => l.length > 3);
  const priced = lines.filter((l) => /\$\s?\d|\d[\d.]{3,}\s*$/.test(l)).length;
  return !(lines.length >= 3 && priced / lines.length >= 0.4);
}
