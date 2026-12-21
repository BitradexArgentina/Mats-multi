import { getAi, member, replyText } from "@/lib/ai-server";
import { READER, TRANSCRIBE, coursePrompt, looksLikeProgram, parseCourse } from "@/lib/course-ai";

/**
 * «Armar un curso desde el programa»: fotos (hasta 4) o texto pegado → borrador del curso. No guarda nada.
 * Solo para el equipo de la tienda o Mats (is_member). Cuenta 1 lectura del cupo diario de la tienda.
 */
const MAX = 4;

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const business = String(form?.get("business") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(business)) return Response.json({ error: "Falta la tienda." }, { status: 400 });
  const pasted = String(form?.get("text") ?? "").trim().slice(0, 12000);
  const files = (form?.getAll("photo") ?? []).filter((f): f is File => f instanceof File && f.size > 0).slice(0, MAX);
  if (!files.length && pasted.length < 40) return Response.json({ error: "Subí fotos del programa o pegá el texto." }, { status: 400 });
  if (files.some((f) => f.size > 4_000_000 || !/^image\//.test(f.type))) return Response.json({ error: "Cada foto tiene que ser una imagen de hasta 4 MB." }, { status: 400 });

  const { supabase, ok } = await member(business);
  if (!ok) return Response.json({ error: "No tenés acceso a esta tienda." }, { status: 403 });
  const { data: left, error: le } = await supabase.rpc("photo_read_take", { p_business: business });
  if (le) return Response.json({ error: "No se pudo leer el programa. Probá de nuevo." }, { status: 500 });
  if (Number(left) < 0) return Response.json({ error: "Ya usaste las 10 lecturas de hoy. Mañana vas a poder seguir." }, { status: 429 });
  const ai = await getAi();
  if (!ai) return Response.json({ error: "La lectura no está disponible en este momento." }, { status: 503 });
  const { data: biz } = await supabase.from("businesses").select("name").eq("id", business).single();

  const t0 = Date.now();
  try {
    // 1) Cada foto se transcribe a texto, todas a la vez.
    const texts = await Promise.all(
      files.map(async (f) => {
        const url = `data:${f.type || "image/jpeg"};base64,${Buffer.from(await f.arrayBuffer()).toString("base64")}`;
        const r = await ai.run(READER, { messages: [{ role: "user", content: [{ type: "text", text: TRANSCRIBE }, { type: "image_url", image_url: { url } }] }], max_tokens: 1500, temperature: 0 });
        return replyText(r);
      }),
    );
    const text = [pasted, ...texts].filter(Boolean).join("\n\n").trim();
    if (text.length < 40) return Response.json({ error: "No encontré texto en las fotos. Probá con fotos más nítidas o pegá el texto." }, { status: 422 });
    const notProgram = Response.json({ error: "Eso no parece el programa de un curso (por ejemplo, es una lista de precios). Subí el temario o programa del curso: módulos, clases o contenidos." }, { status: 422 });
    if (!looksLikeProgram(text)) return notProgram;
    // 2) Con todo el texto se arma el curso (la IA también avisa si no es un programa).
    const r = await ai.run(READER, { messages: [{ role: "user", content: coursePrompt(text, String(biz?.name ?? "la academia")) }], max_tokens: 2000, temperature: 0.2 });
    const reply = replyText(r);
    if (/NO_ES_PROGRAMA/.test(reply)) return notProgram;
    const course = parseCourse(reply);
    if (!course.t && !course.mods.length) return Response.json({ error: "No pude armar el curso con ese programa. Probá con otras fotos o pegá el texto." }, { status: 422 });
    return Response.json({ course, left: Number(left), ms: Date.now() - t0 });
  } catch (e) {
    console.error("academia-programa", e);
    return Response.json({ error: "No se pudo leer el programa. Probá de nuevo." }, { status: 502 });
  }
}
