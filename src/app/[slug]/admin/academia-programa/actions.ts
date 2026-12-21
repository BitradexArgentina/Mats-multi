"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/admin";
import { hasFeature } from "@/lib/features";
import { accessOf } from "@/lib/academia-setup";

const Draft = z.object({
  t: z.string().trim().min(1).max(120),
  sub: z.string().trim().max(120),
  tipo: z.enum(["online", "presencial"]),
  price: z.number().int().min(0).max(100_000_000),
  dur: z.string().trim().max(60),
  dates: z.string().trim().max(300),
  acc: z.string().trim().max(80).default(""),
  desc: z.string().trim().max(1200),
  learn: z.array(z.string().trim().max(160)).max(10),
  who: z.array(z.string().trim().max(160)).max(6),
  mods: z
    .array(z.object({ t: z.string().trim().min(1).max(80), sum: z.string().trim().max(300), lessons: z.array(z.object({ t: z.string().trim().min(1).max(140), v: z.string().trim().max(400) })).max(40) }))
    .max(20),
  faqs: z.array(z.object({ q: z.string().trim().min(1).max(140), a: z.string().trim().min(1).max(400) })).max(6),
});
export type DraftIn = z.infer<typeof Draft>;

type Lesson = { id: string; cid: string; mod?: string; t: string; type: string; v?: string };
type State = { courses?: { id: string; src?: string }[]; lessons?: Omit<Lesson, "v">[] } & Record<string, unknown>;

const oneLine = (s: string) => s.replace(/[\n|]+/g, " ").trim();

/**
 * Crea el curso armado desde el programa, OCULTO (act:false) para que el dueño lo revise y publique en el panel de la academia.
 * Las clases con link se suman como clases del campus; las que no tienen link quedan solo en el temario.
 * Con la sesión del dueño (mismas tablas que el panel de la academia). Respeta el límite de cursos del plan.
 */
export async function createCourse(slug: string, input: unknown): Promise<{ ok: boolean; error?: string; lessons?: number }> {
  const d = Draft.safeParse(input);
  if (!d.success) return { ok: false, error: "Revisá el curso: falta el nombre o algún texto es muy largo." };
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) return { ok: false, error: "Solo el dueño puede crear cursos." };
  if (!hasFeature(biz, "academia")) return { ok: false, error: "Esta tienda no tiene la academia activada." };
  const [{ data: cfg }, { data: priv }] = await Promise.all([
    supabase.from("academia_cfg").select("val").eq("business_id", biz.id).eq("key", "state").maybeSingle(),
    supabase.from("academia_lessons").select("val,comu").eq("business_id", biz.id).maybeSingle(),
  ]);
  const state = (cfg?.val ?? {}) as State;
  const own = (state.courses ?? []).filter((c) => !c.src).length;
  if (biz.max_courses != null && own >= biz.max_courses) return { ok: false, error: `Tu plan incluye hasta ${biz.max_courses} cursos. Para sumar más, escribinos.` };

  const c = d.data;
  const cid = `c${Date.now()}`;
  const course = {
    id: cid,
    tipo: c.tipo,
    act: false,
    img: "k:aca",
    t: c.t,
    sub: c.sub,
    price: c.price,
    oldp: 0,
    vid: "",
    sample: "",
    desc: c.desc,
    learn: c.learn.map(oneLine).filter(Boolean).join("\n"),
    mods: c.mods.map((m) => `${oneLine(m.t)}|${oneLine([m.sum, m.lessons.length ? `Clases: ${m.lessons.map((l) => l.t).join(" · ")}` : ""].filter(Boolean).join(" "))}`).join("\n"),
    who: c.who.map(oneLine).filter(Boolean).join("\n"),
    dates: [c.dur, c.dates].filter(Boolean).join(" · "),
    cupos: 0,
    faqs: c.faqs.map((f) => `${oneLine(f.q)}|${oneLine(f.a)}`).join("\n"),
    cuotas: 1,
    sen: "",
    accs: false,
    ...(accessOf(c.acc) ? { dur: accessOf(c.acc) } : {}),
  };
  const now = Date.now();
  const added: Lesson[] = [];
  for (const m of c.mods)
    for (const l of m.lessons) {
      const link = l.v.match(/https?:\/\/\S+/)?.[0];
      if (link) added.push({ id: `l${now + added.length}`, cid, mod: m.t, t: l.t, type: "yt", v: link });
    }
  const full = (Array.isArray(priv?.val) ? priv.val : (state.lessons ?? [])) as Lesson[];
  const all = [...full, ...added];
  const pub = all.map(({ id, cid: x, mod, t, type }) => ({ id, cid: x, mod, t, type }));
  const ts = new Date().toISOString();
  if (added.length) {
    const e1 = await supabase.from("academia_lessons").upsert({ business_id: biz.id, val: all, comu: priv?.comu ?? {}, updated_at: ts });
    if (e1.error) return { ok: false, error: "No se pudieron guardar las clases. Probá de nuevo." };
  }
  const e2 = await supabase.from("academia_cfg").upsert({ business_id: biz.id, key: "state", val: { ...state, courses: [...(state.courses ?? []), course], lessons: pub }, updated_at: ts });
  if (e2.error) return { ok: false, error: "No se pudo crear el curso. Probá de nuevo." };
  revalidatePath(`/${slug}`, "layout");
  return { ok: true, lessons: added.length };
}
