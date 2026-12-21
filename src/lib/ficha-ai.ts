/**
 * Ficha completa de un servicio redactada por la IA, con el nivel de las tiendas que arma Mats:
 * frase corta, descripción, «Qué incluye», «Antes del turno», «Cuidados después» y «Mantenimiento y retoques».
 * Siempre va marcada como sugerida para que el negocio la revise. Nunca lleva precios, duraciones ni promesas médicas.
 */

/** Redactor: una llamada por servicio y todas a la vez (así cada ficha es propia y no se repiten frases). */
export const WRITER = "@cf/mistralai/mistral-small-3.1-24b-instruct";

/** Adjetivos con género para el cliente: se cambian por una forma neutra (regla de lenguaje inclusivo). */
const GENDER: [RegExp, string][] = [
  [/\b(relajad|renovad|cansad)[oa]s?\b/gi, "con más bienestar"],
  [/\b(hermos|lind)[oa]s\b/gi, "impecables"],
  [/\b(hermos|lind)[oa]\b/gi, "impecable"],
];

const SECTIONS = ["Qué incluye", "Antes del turno", "Cuidados después", "Mantenimiento y retoques"] as const;

/** Ejemplo propio (no de ninguna tienda real) con el nivel de detalle esperado. */
const EXAMPLE = `FRASE: Pestañas más largas y con curva natural, sin extensiones ✨
DESCRIPCIÓN: Servicio de lifting que eleva y curva tus pestañas naturales desde la raíz. Ideal para lucir una mirada abierta y prolija todos los días, sin necesidad de máscara.
## Qué incluye
• Limpieza y preparación de las pestañas.
• Elección de la curvatura según tu ojo.
• Aplicación del producto de elevación y fijación.
• Nutrición final de las pestañas.
## Antes del turno
• Asistir sin maquillaje en los ojos.
• Avisar si usás lentes de contacto.
• Llegar puntualmente al horario reservado.
## Cuidados después
• No mojar las pestañas durante las primeras 24 horas.
• Evitar frotar los ojos.
• No usar máscara a prueba de agua los primeros días.
## Mantenimiento y retoques
Se recomienda repetir el servicio cuando notes que la curva se fue perdiendo.`;

/** Términos que la IA suele confundir, de varios rubros (ej. «capping» es de uñas, no de pestañas). */
const GLOSSARY = `Glosario por rubro (usalo solo si aplica):
- Uñas: capping / kapping = capa de gel o polygel sobre la uña natural; esculpidas = uñas largas armadas con acrílico o gel; soft gel = tips de gel; semipermanente = esmalte en gel con lámpara; service = mantenimiento o relleno; manicura rusa = limpieza profunda de cutículas con torno.
- Cejas y pestañas: lifting = curvado de pestañas naturales; laminado = de cejas o pestañas según el nombre; perfilado = forma de cejas; extensiones pelo a pelo o volumen; microblading y micropigmentación = maquillaje semipermanente.
- Barbería y peluquería: fade / degradé, taper, perfilado de barba, afeitado con navaja y toalla caliente, mechas, balayage, babylights, nutrición, botox capilar y alisado son tratamientos de cabello, no de piel.
- Estética y spa: limpieza facial profunda, peeling, dermaplaning, radiofrecuencia, HIFU, drenaje linfático, maderoterapia, depilación definitiva láser o descartable con cera.
- Salud: consulta, control, limpieza dental, blanqueamiento, kinesiología, nutrición, psicología (nunca prometer curas ni resultados).
- Bienestar y deporte: yoga, pilates reformer o mat, funcional, clase de prueba, pase libre, pack de clases.
- Clases y cursos: clase individual o grupal, nivel inicial, intermedio o avanzado, online o presencial, mensual.
- Mascotas: baño, corte, deslanado, corte de uñas. Tatuajes: sesión, diseño, retoque, piercing.`;

/** El ejemplo es de otro servicio: solo marca el formato. El contexto (rubro y la lista completa) evita confundir el tipo de servicio. */
export const fichaPrompt = (store: string, name: string, cat: string, rubro = "", others: string[] = []) => `Sos redactor profesional de fichas de servicios para la tienda online de «${store}», un negocio de Argentina${rubro ? ` del rubro «${rubro}»` : ""}.
${others.length ? `Su lista de servicios es: ${others.slice(0, 40).join("; ")}. Usala para entender a qué se dedica y qué significa «${name}» en ese contexto (ej.: en una lista de uñas, «capping» es de uñas).
` : ""}${GLOSSARY}
Escribí la ficha del servicio «${name}»${cat ? ` (categoría: ${cat})` : ""}. Copiá EXACTAMENTE el formato y el nivel de detalle de este ejemplo, que es de OTRO servicio (no copies su contenido):

${EXAMPLE}

Reglas:
- Español de Argentina con «vos» en la frase y la descripción (lucí, tus uñas). En los puntos usá infinitivo como el ejemplo (Asistir, Evitar, No mojar). Tono cálido y profesional, ortografía perfecta.
- Todo tiene que ser específico de «${name}» y de ese rubro: qué se hace en ese servicio, cómo prepararse y qué hacer después.\n- Si es una clase, curso, consulta o sesión, adaptá el sentido de cada sección sin cambiar los títulos: «Qué incluye» = qué se hace o se ve; «Antes del turno» = qué llevar o cómo prepararse; «Cuidados después» = recomendaciones para después; «Mantenimiento y retoques» = cada cuánto conviene volver.\n- El emoji de la frase tiene que ser del rubro (💈 barbería, 💆 estética, 🧘 yoga, 🦷 odontología, 📚 clases, 🐾 mascotas, 💅 uñas, etc.).
- FRASE: una sola línea de venta de hasta 80 caracteres, que no repita el nombre del servicio, con un emoji al final.
- La FRASE tiene que nombrar el beneficio concreto de ESTE servicio (no sirve una genérica como «Sonreí con confianza» que vale para cualquiera). Voseo siempre: sonreí, mantené, lucí (nunca sonríe, mantén, luce).
- No inventes datos del negocio: nada de «profesionales certificados», años de experiencia, materiales, marcas ni aparatos que la lista no diga.
- Si el servicio es para mascotas, hablá del animal («su pelaje», «sus uñas»), nunca de la persona.
- DESCRIPCIÓN: 2 oraciones que expliquen en qué consiste y para quién es ideal.
- Cada sección con 3 a 6 puntos cortos que empiecen con «• », salvo «Mantenimiento y retoques», que es una oración.
- Lenguaje neutro: nada de «relajada», «linda», «renovada» para la persona.
- NO pongas precios, duraciones, porcentajes, marcas, garantías ni promesas de resultados (nada de «sin dolor», «reduce la celulitis», «efectivo», «elimina», «cura», «para siempre»).
- Si no sabés bien qué es el servicio, escribí puntos generales y prudentes de ese rubro.
- Respondé SOLO con la ficha, sin nada antes ni después.`;

/** Convierte la respuesta del redactor en frase corta + descripción con secciones «## Título» (formato de la ficha). */
export function parseFicha(raw: string): { short: string; descr: string } {
  const text = raw.replace(/\r/g, "").replace(/\*\*/g, "");
  const short = (text.match(/FRASE:\s*(.+)/i)?.[1] ?? "").trim();
  const intro = (text.match(/DESCRIPCI[OÓ]N:\s*([\s\S]*?)(?=\n\s*##|$)/i)?.[1] ?? "").trim();
  const parts = [intro];
  for (const t of SECTIONS) {
    const re = new RegExp(`##\\s*${t}\\s*\\n([\\s\\S]*?)(?=\\n\\s*##|$)`, "i");
    const body = (text.match(re)?.[1] ?? "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => (t === "Mantenimiento y retoques" ? l : `• ${l.replace(/^[•\-*·]\s*/, "")}`))
      .join("\n");
    if (body) parts.push(`## ${t}\n${body}`);
  }
  let descr = parts.filter(Boolean).join("\n\n");
  let s = short;
  for (const [re, rep] of GENDER) {
    descr = descr.replace(re, rep);
    s = s.replace(re, rep);
  }
  return { short: s.slice(0, 120), descr: descr.slice(0, 2000) };
}
