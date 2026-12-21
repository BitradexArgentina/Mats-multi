import { z } from "zod";
import { getAi, member, replyText } from "@/lib/ai-server";
import { brandPrompt, parseBrand } from "@/lib/brand-ai";
import { READER } from "@/lib/course-ai";

/** Textos de la marca (frase, bienvenida, tarjeta, «Sobre nosotros»). No guarda nada. Solo el equipo de la tienda. */
const Body = z.object({
  business: z.string().uuid(),
  name: z.string().trim().min(1).max(80),
  rubro: z.string().trim().max(60).default(""),
  diff: z.string().trim().max(400).default(""),
  tone: z.enum(["cercano", "elegante", "divertido", "otro"]),
  toneText: z.string().trim().max(160).default(""),
});

export async function POST(req: Request) {
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: "Faltan datos." }, { status: 400 });
  const { ok, supabase } = await member(b.data.business);
  if (!ok) return Response.json({ error: "No tenés acceso a esta tienda." }, { status: 403 });
  const ai = await getAi();
  if (!ai) return Response.json({ error: "La IA no está disponible en este momento." }, { status: 503 });
  const { data: items } = await supabase.from("items").select("name").eq("business_id", b.data.business).eq("active", true).limit(25);
  try {
    const r = await ai.run(READER, {
      messages: [{ role: "user", content: brandPrompt({ ...b.data, services: (items ?? []).map((x) => String(x.name)) }) }],
      max_tokens: 500,
      temperature: 0.5,
    });
    const w = parseBrand(replyText(r));
    if (!w.headline && !w.welcome) return Response.json({ error: "No se pudo escribir. Probá de nuevo." }, { status: 502 });
    return Response.json(w);
  } catch (e) {
    console.error("marca-ia", e);
    return Response.json({ error: "No se pudo escribir. Probá de nuevo." }, { status: 502 });
  }
}
