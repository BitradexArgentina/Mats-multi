/**
 * La descripción de un servicio admite secciones desplegables (como en Luciana):
 *
 *   Texto principal…
 *   ## Qué incluye
 *   - Evaluación de las pestañas naturales.
 *   ## Antes del turno
 *   …
 */
export function splitSections(descr: string) {
  const parts = descr.split(/^##\s+/m);
  const intro = parts.shift()?.trim() ?? "";
  const sections = parts
    .map((p) => {
      const [title, ...rest] = p.split("\n");
      return { title: title.trim(), body: rest.join("\n").trim() };
    })
    .filter((s) => s.title && s.body);
  return { intro, sections };
}
