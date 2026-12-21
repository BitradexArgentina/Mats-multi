import { z } from "zod";
import { getAi, member, replyText } from "@/lib/ai-server";
import { WRITER, fichaPrompt, parseFicha } from "@/lib/ficha-ai";
import { CATEGORIZER, categorizePrompt, parseCategories } from "@/lib/categorize";
import { RUBROS } from "@/lib/rubros";
import { bestTemplate, similarity, type TemplateItem } from "@/lib/service-match";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * Fichas sugeridas para los servicios leídos de una lista (no guarda nada).
 * 1) Si el nombre se parece a un servicio de las plantillas por rubro con ficha completa, se usa esa (ya revisada) y su duración.
 * 2) Si no, la IA arma la ficha completa (lib/ficha-ai.ts), marcada como sugerida para que el negocio la revise.
 */
const Body = z.object({
  business: z.string().uuid(),
  rubro: z.string().max(40).default(""),
  /** Solo para comparar redactores. */
  m: z.enum(["@cf/mistralai/mistral-small-3.1-24b-instruct", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"]).optional(),
  rows: z
    .array(z.object({ nombre: z.string().trim().min(1).max(120), duracion_min: z.number().int().nullable(), categoria: z.string().max(60).default("") }))
    .min(1)
    .max(60),
});

type Ficha = { short: string; descr: string; dur: number | null; src: "plantilla" | "ia" | "" };

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Datos inválidos." }, { status: 400 });
  const { business, rubro, rows, m } = body.data;
  const t0 = Date.now();
  const { supabase, ok } = await member(business);
  if (!ok) return Response.json({ error: "No tenés acceso a esta tienda." }, { status: 403 });

  const pub = createPublicClient();
  const [{ data: biz }, { data: stores }, { data: mine }] = await Promise.all([
    supabase.from("businesses").select("name").eq("id", business).single(),
    pub.from("businesses").select("id,slug,name").in("slug", RUBROS.map((r) => r.slug)),
    supabase.from("items").select("category").eq("business_id", business).limit(300),
  ]);
  const existing = [...new Set((mine ?? []).map((x) => String(x.category ?? "").trim()).filter(Boolean))];
  const storeOf = new Map((stores ?? []).map((s) => [s.id as string, s as { slug: string; name: string }]));
  const { data: items } = await pub
    .from("items")
    .select("business_id,name,short,descr,duration_min,kind")
    .in("business_id", [...storeOf.keys()])
    .eq("active", true);
  const name = String(biz?.name ?? "");
  // Solo plantillas con ficha completa (frase y descripción con secciones).
  const list: TemplateItem[] = (items ?? [])
    .filter((i) => i.short && String(i.descr ?? "").includes("## "))
    .map((i) => ({
      name: i.name as string,
      short: i.short as string,
      descr: i.descr as string,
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

  const names = rows.map((r) => r.nombre);
  let rubroLabel = RUBROS.find((x) => x.slug === rubro)?.label.replace(/\s*\(.*\)$/, "") ?? "";
  const ai = await getAi();
  // Primero el rubro y las categorías (una llamada corta): así la ficha sabe de qué negocio se trata.
  let cats: string[] = rows.map(() => "");
  if (ai) {
    try {
      const res = await ai.run(CATEGORIZER, { messages: [{ role: "user", content: categorizePrompt(names, rubroLabel, existing) }], max_tokens: 40 + rows.length * 14, temperature: 0.1 });
      const c = parseCategories(replyText(res), rows.length, existing);
      cats = c.cats;
      if (!rubroLabel && c.rubro) rubroLabel = c.rubro;
    } catch (e) {
      console.error("categorias", e);
    }
  }
  if (ai && out.some((f) => !f.src)) {
    const todo = out.map((f, i) => (f.src ? -1 : i)).filter((i) => i >= 0);
    // Una ficha por llamada, de a 10 a la vez.
    for (let k = 0; k < todo.length; k += 10) {
      await Promise.all(
        todo.slice(k, k + 10).map(async (i) => {
          try {
            const res = await ai.run(m ?? WRITER, { messages: [{ role: "user", content: fichaPrompt(name, rows[i].nombre, rows[i].categoria || cats[i], rubroLabel, names) }], max_tokens: 700, temperature: 0.4 });
            const f = parseFicha(replyText(res));
            if (f.descr) out[i] = { short: similarity(f.short, rows[i].nombre) >= 0.9 ? "" : f.short, descr: f.descr, dur: null, src: "ia" };
          } catch (e) {
            console.error("fichas", e);
          }
        }),
      );
    }
  }
  return Response.json({ fichas: out.map((f, i) => ({ ...f, cat: rows[i].categoria ? "" : cats[i] })), rubro: rubroLabel, ms: Date.now() - t0 });
}
