import { z } from "zod";
import { getAi, member, replyText } from "@/lib/ai-server";
import { ACA_DEFAULTS, parseWriting, writingPrompt } from "@/lib/academia-setup";
import { READER } from "@/lib/course-ai";

/** Redacción de la portada de la academia (frase, «Sobre nosotros», áreas). No guarda nada. Solo el equipo de la tienda. */
const Body = z.object({
  business: z.string().uuid(),
  name: z.string().trim().min(1).max(80),
  a: z.object({
    teach: z.string().trim().min(2).max(120),
    teacher: z.string().trim().max(80),
    years: z.number().int().min(0).max(80).nullable(),
    modo: z.enum(["online", "presencial", "ambas"]),
    level: z.enum(["cero", "experiencia", "ambos"]),
    cert: z.boolean(),
    vivo: z.boolean(),
    apoyo: z.boolean(),
    material: z.boolean(),
    extra: z.string().trim().max(300).default(""),
  }),
});

export async function POST(req: Request) {
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return Response.json({ error: "Contanos qué enseñás (al menos 2 letras)." }, { status: 400 });
  const { ok } = await member(b.data.business);
  if (!ok) return Response.json({ error: "No tenés acceso a esta tienda." }, { status: 403 });
  const ai = await getAi();
  if (!ai) return Response.json({ error: "La IA no está disponible en este momento." }, { status: 503 });
  try {
    const r = await ai.run(READER, { messages: [{ role: "user", content: writingPrompt({ ...ACA_DEFAULTS, ...b.data.a, custom: { extra: b.data.a.extra } }, { name: b.data.name }) }], max_tokens: 600, temperature: 0.4 });
    const w = parseWriting(replyText(r));
    if (!w.about && !w.q) return Response.json({ error: "No se pudo escribir. Probá de nuevo." }, { status: 502 });
    return Response.json(w);
  } catch (e) {
    console.error("academia-rapida", e);
    return Response.json({ error: "No se pudo escribir. Probá de nuevo." }, { status: 502 });
  }
}
