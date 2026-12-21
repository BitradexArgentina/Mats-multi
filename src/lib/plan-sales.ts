/** Funciones de cada plan contadas «para vender», compartidas por la página de ventas y los paneles. */
export const SALE_GROUPS: { title: string; keys: [string, string][] }[] = [
  {
    title: "Armado rápido con IA",
    keys: [
      ["carga_rapida", "Tu tienda armada en minutos: todo en una pantalla"],
      ["precios_foto", "Servicios desde una foto de tu lista de precios, con ficha, duración y categoría"],
      ["ia_marca", "Colores sacados de tu logo y textos de tu marca escritos con IA"],
      ["ia_reglas", "Reglas de turnos, condiciones y preguntas frecuentes en 1 minuto"],
      ["aca_rapida", "Web de tu academia armada en minutos"],
      ["aca_programa", "Cursos completos desde la foto del programa"],
    ],
  },
  {
    title: "Tu tienda y tu turnero",
    keys: [
      ["turnero", "Turnero online 24 h con seña"],
      ["fotos", "Logo, banner y fotos de cada servicio"],
      ["diseno", "Diseño libre: colores, fondo y secciones"],
      ["trabajos", "Carrusel de trabajos (antes y después)"],
      ["studio", "Página del studio con reseñas"],
      ["grev", "Botón de reseñas en Google"],
      ["promo", "Promo emergente al entrar"],
    ],
  },
  {
    title: "Turnos sin trabajo extra",
    keys: [
      ["reagendar", "El cliente reagenda o cancela solo"],
      ["semana", "Agenda semanal"],
      [
        "historias",
        "Agenda para historias de Instagram: 5 diseños y el color que elijas",
      ],
      ["cuidados", "Cuidados después del servicio por WhatsApp"],
      ["espera", "Lista de espera automática"],
      ["sobreturno", "Turnos extra fuera de agenda"],
      ["retoque", "Aviso de retoque para que vuelva"],
      ["bk_del", "Eliminar turnos con historial para recuperarlos"],
    ],
  },
  {
    title: "Cobros",
    keys: [
      ["mp_auto", "Mercado Pago automático"],
      ["cobros", "Caja del día por medio de pago"],
      ["stats", "Estadísticas de ingresos y clientes"],
    ],
  },
  {
    title: "Vender más",
    keys: [
      ["giftcards", "Gift cards con tu marca"],
      ["cupones", "Cupones de descuento"],
      ["fidelidad", "Tarjeta de fidelidad con sellos"],
    ],
  },
  {
    title: "Tus clientes",
    keys: [
      ["clientes", "Ficha de cada cliente con historial"],
      ["cumple", "Cumpleaños con saludo listo"],
      ["noshow", "Control de ausencias («No vino»)"],
    ],
  },
  {
    title: "Avisos automáticos",
    keys: [
      ["push", "Aviso en tu celular por cada reserva"],
      ["avisos", "Recordatorio por email al cliente"],
      ["gcal", "Turnos en Google Calendar"],
    ],
  },
  {
    title: "Academia online",
    keys: [
      ["academia", "Academia con tu marca y campus de estudiantes"],
      ["aca_cuotas", "Cursos en cuotas"],
      ["aca_examen", "Examen y certificado verificable"],
      ["aca_vivo", "Clases en vivo con cupo"],
      ["aca_comu", "Comunidad de estudiantes"],
      ["aca_ref", "Código para recomendar"],
      ["aca_kit", "Kit de materiales"],
      ["aca_mentoria", "Mentorías individuales"],
    ],
  },
  {
    title: "Tu panel",
    keys: [
      ["invitados", "Equipo con permisos"],
      ["backups", "Copias de seguridad"],
      ["frases", "Frase motivadora del día"],
      ["musica", "Música en tu panel"],
      ["soporte", "Soporte directo con Mats"],
    ],
  },
];

/** Las partes de la academia vienen con la academia (igual que en hasFeature). La agenda para historias viene con todo plan que tiene turnero, incluso el gratis. Reseñas en Google, cargar precios con una foto, la marca con IA y la carga rápida vienen en todos; reglas con IA y eliminar turnos, con el turnero. */
export const planHas = (on: readonly string[], f: string) =>
  f.startsWith("aca_")
    ? on.includes("academia")
    : f === "grev" || f === "precios_foto" || f === "ia_marca" || f === "carga_rapida"
      ? true
      : f === "historias" || f === "cuidados" || f === "ia_reglas" || f === "bk_del"
        ? on.includes("turnero")
        : on.includes(f);

type Meta = Record<
  string,
  { label?: string; price?: number | string; order?: number } | undefined
>;

/**
 * El plan siguiente para crecer y lo que suma. Camino: Esencial → Profesional → Studio Total;
 * Academia → Studio Total. Si no hay uno más completo, null.
 */
export function nextPlan(
  tier: string,
  meta: Meta,
  plans: Record<string, readonly string[]>,
) {
  const cur = plans[tier] ?? [];
  const paid = Object.entries(meta)
    .filter(
      ([k, v]) =>
        k !== tier &&
        v?.label &&
        Number(v.price) > Number(meta[tier]?.price ?? 0),
    )
    .map(([k, v]) => ({
      k,
      v,
      adds: SALE_GROUPS.flatMap((g) => g.keys).filter(
        ([f]) => planHas(plans[k] ?? [], f) && !planHas(cur, f),
      ),
    }))
    // Debe incluir todo lo que ya tiene (si no, sería un cambio de rubro, no una mejora).
    .filter(
      (x) =>
        cur.every((f) => (plans[x.k] ?? []).includes(f)) && x.adds.length > 0,
    )
    .sort((a, b) => Number(a.v!.price) - Number(b.v!.price));
  const n = paid[0];
  return n
    ? {
        key: n.k,
        label: n.v!.label!,
        price: Number(n.v!.price),
        adds: n.adds.map(([, t]) => t),
      }
    : null;
}

/** Límites del plan en una línea («1 profesional · hasta 30 servicios y productos · turnos sin límite»). */
export function planLimits(
  v:
    | {
        pros?: number;
        max_items?: number;
        max_turnos?: number;
        courses?: number;
      }
    | undefined,
  academia = false,
  withPros = true,
) {
  const pros = Math.max(1, Number(v?.pros) || 1);
  const items = Number(v?.max_items) || 0;
  const turnos = Number(v?.max_turnos) || 0;
  return [
    withPros
      ? `${pros} profesional${pros === 1 ? "" : "es"} incluido${pros === 1 ? "" : "s"}`
      : "",
    items > 0
      ? `hasta ${items} servicios y productos`
      : "servicios y productos ilimitados",
    turnos > 0 ? `hasta ${turnos} turnos por mes` : "turnos ilimitados",
    academia ? `${Number(v?.courses) || 0} cursos incluidos` : "",
  ]
    .filter(Boolean)
    .join(" · ")
    .replace(/^./, (c) => c.toUpperCase());
}
