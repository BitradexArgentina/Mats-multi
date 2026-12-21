import { getAi, member, replyText } from "@/lib/ai-server";
import { MODEL } from "@/lib/price-photo";

/**
 * Fotos de trabajos en lote: la IA mira cada foto (achicada) y propone a qué servicio de la lista va.
 * No guarda nada: la persona confirma o cambia cada una antes de cargar.
 * Respuesta: para cada foto, el número de servicio (desde 0) o null si no se parece a ninguno.
 */
const MAX = 20;

const PROMPT = (names: string[]) => `Esta es una foto de un trabajo de un negocio. Servicios del negocio:
${names.map((n, i) => `${i + 1}. ${n}`).join("\n")}
Primero decí en 2 o 3 palabras qué trabajo muestra la foto (por ejemplo: uñas esculpidas, pestañas, corte de pelo, limpieza facial).
Después elegí el servicio SOLO si la foto muestra ese mismo tipo de trabajo. Una foto de pelo no va en un servicio de uñas; una de la cara no va en uno de uñas o de pelo. Ante la duda, 0.
Respondé SOLO un renglón con este formato: trabajo | número`;

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const business = String(form?.get("business") ?? "");
  let names: string[] = [];
  try {
    names = (JSON.parse(String(form?.get("names") ?? "[]")) as unknown[]).map((n) => String(n).slice(0, 120)).slice(0, 60);
  } catch {}
  const files = (form?.getAll("photo") ?? []).filter((f): f is File => f instanceof File && f.size > 0 && f.size < 600_000 && /^image\//.test(f.type)).slice(0, MAX);
  if (!/^[0-9a-f-]{36}$/i.test(business) || !names.length || !files.length) return Response.json({ error: "Faltan datos." }, { status: 400 });
  const { ok } = await member(business);
  if (!ok) return Response.json({ error: "No tenés acceso a esta tienda." }, { status: 403 });
  const ai = await getAi();
  if (!ai) return Response.json({ to: files.map(() => null) });

  const one = async (f: File) => {
    try {
      const url = `data:${f.type};base64,${Buffer.from(await f.arrayBuffer()).toString("base64")}`;
      const res = await ai.run(MODEL, {
        messages: [{ role: "user", content: [{ type: "text", text: PROMPT(names) }, { type: "image_url", image_url: { url } }] }],
        max_tokens: 24,
        temperature: 0,
      });
      const n = Number(replyText(res).split("|").pop()?.match(/\d+/)?.[0] ?? 0);
      return n >= 1 && n <= names.length ? n - 1 : null;
    } catch (e) {
      console.error("fotos", e);
      return null;
    }
  };
  // De a 5 a la vez para no saturar.
  const to: (number | null)[] = [];
  for (let i = 0; i < files.length; i += 5) to.push(...(await Promise.all(files.slice(i, i + 5).map(one))));
  return Response.json({ to });
}
