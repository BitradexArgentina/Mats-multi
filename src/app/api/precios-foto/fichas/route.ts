import { z } from "zod";
import { getAi, member, replyText } from "@/lib/ai-server";
import { RUBROS } from "@/lib/rubros";
import { bestTemplate, similarity, type TemplateItem } from "@/lib/service-match";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * Fichas sugeridas para los servicios leídos de una lista (no guarda nada).
 * 1) Si el nombre se parece a un servicio de las plantillas por rubro, se usa esa ficha (ya revisada) y su duración.
 * 2) Si no, la IA escribe solo la frase corta y 1 o 2 oraciones generales. Nunca cuidados, contraindicaciones,
 *    precios, duraciones ni promesas: eso lo completa el negocio.
 */
const Body = z.object({
  business: z.string().uuid(),
  rubro: z.string().max(40).default(""),
  /** Solo para comparar redactores. */
  m: z.enum(["@cf/mistralai/mistral-small-3.1-24b-instruct", "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/meta/llama-4-scout-17b-16e-instruct"]).optional(),
  rows: z.array(z.object({ nombre: z.string().trim().min(1).max(120), duracion_min: z.number().int().nullable() })).min(1).max(60),
});

/**
 * Redactor de las fichas (texto, sin imagen). Comparado 2026-12-21 con 12 servicios de uñas:
 * Llama 3.3 70B dio frases distintas y con voseo en 10 s; Mistral Small repetía la misma frase; Llama 4 Scout tardó 53 s.
 */
const WRITER = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
/** Adjetivos con género para el cliente: si aparecen, esa descripción no se usa (regla de lenguaje neutro). */
const GENDER = /\b(relajad|renovad|hermos|lind|cansad)[oa]s?\b/i;

export type Ficha = { short: string; descr: string; dur: number | null; src: "plantilla" | "ia" | "" };

const PROMPT = (store: string, names: string[]) => `Sos redactor de una tienda online argentina («${store}»). Para cada servicio de la lista escribí:
- una frase corta de venta (máximo 90 caracteres), distinta para cada servicio y que NO repita el nombre
- una descripción de 1 o 2 oraciones (máximo 220 caracteres) que diga en general en qué consiste.
Reglas:
- Español de Argentina con «vos»: «lucí», «cuidá», «date», «disfrutá», «elegí». Nunca «luce», «cuida», «añade», «lleva».
- Lenguaje neutro: sin palabras con género para el cliente (nada de «renovada», «linda», «lista»). Usá «te vas a sentir bien», «para vos».
- Cada frase tiene que ser diferente: no repitas la misma idea en dos servicios.
- NO pongas precios, duraciones, cantidades, porcentajes, marcas, garantías, resultados médicos ni promesas.
- NO digas qué incluye ni cómo se hace paso a paso: eso lo completa el negocio.
- Si no sabés qué es un servicio, escribí algo general y prudente.
Ejemplo de formato:
1 | Mirada intensa sin máscara de pestañas | Curvamos tus pestañas naturales para que se vean más largas y definidas.
Respondé SOLO con un renglón por servicio, en el mismo orden:
número | frase corta | descripción
Servicios:
${names.map((n, i) => `${i + 1}. ${n}`).join("\n")}`;

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Datos inválidos." }, { status: 400 });
  const { business, rubro, rows, m } = body.data;
  const t0 = Date.now();
  const { supabase, ok } = await member(business);
  if (!ok) return Response.json({ error: "No tenés acceso a esta tienda." }, { status: 403 });

  const pub = createPublicClient();
  const slugs = RUBROS.map((r) => r.slug);
  const [{ data: biz }, { data: stores }] = await Promise.all([
    supabase.from("businesses").select("name").eq("id", business).single(),
    pub.from("businesses").select("id,slug,name").in("slug", slugs),
  ]);
  const storeOf = new Map((stores ?? []).map((s) => [s.id as string, s as { slug: string; name: string }]));
  const { data: items } = await pub
    .from("items")
    .select("business_id,name,short,descr,duration_min,kind")
    .in("business_id", [...storeOf.keys()])
    .eq("active", true);
  const name = String(biz?.name ?? "");
  const list: TemplateItem[] = (items ?? []).map((i) => ({
    name: i.name as string,
    short: (i.short as string) ?? "",
    descr: (i.descr as string) ?? "",
    duration_min: (i.duration_min as number | null) ?? null,
    kind: i.kind as string,
    store: storeOf.get(i.business_id as string)?.slug ?? "",
  }));
  // El nombre de la tienda de muestra se cambia por el de esta tienda.
  const own = (t: string, store: string) => {
    const n = [...storeOf.values()].find((s) => s.slug === store)?.name;
    return n && name ? t.split(n).join(name) : t;
  };

  const out: Ficha[] = rows.map((r) => {
    const t = bestTemplate(r.nombre, list, rubro);
    if (!t) return { short: "", descr: "", dur: null, src: "" };
    // La demo se usa para pruebas (duraciones tocadas): solo se toman duraciones razonables.
    const dur = r.duracion_min ?? (t.duration_min && t.duration_min >= 15 ? t.duration_min : null);
    return { short: own(t.short, t.store).slice(0, 120), descr: own(t.descr, t.store).slice(0, 2000), dur, src: "plantilla" };
  });

  const missing = out.map((f, i) => (f.src ? -1 : i)).filter((i) => i >= 0);
  const ai = missing.length ? await getAi() : undefined;
  if (ai) {
    try {
      const res = await ai.run(m ?? WRITER, { messages: [{ role: "user", content: PROMPT(name, missing.map((i) => rows[i].nombre)) }], max_tokens: 2000, temperature: 0.5 });
      for (const line of replyText(res).split("\n")) {
        const [n, short, descr] = line.split("|").map((c) => c.trim());
        const k = Number(n?.replace(/\D/g, "")) - 1;
        const i = missing[k];
        // Una «frase» que solo repite el nombre no sirve: se deja vacía.
        if (i === undefined || !short || similarity(short, rows[i].nombre) >= 0.9) continue;
        const d = (descr ?? "").trim();
        out[i] = { short: GENDER.test(short) ? "" : short.slice(0, 120), descr: GENDER.test(d) ? "" : d.slice(0, 400), dur: null, src: "ia" };
      }
    } catch (e) {
      console.error("fichas", e);
    }
  }
  return Response.json({ fichas: out, ms: Date.now() - t0 });
}
