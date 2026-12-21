import { getCloudflareContext } from "@opennextjs/cloudflare";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { MAX_PHOTOS, MODEL, MODEL_FALLBACK, PROMPT, SaveSchema, parseReply, type PhotoRow } from "@/lib/price-photo";
import { insertParsed } from "@/lib/setup";
import { supabaseUrl } from "@/lib/supabase/env";
import type { Business } from "@/types/db";

type Ai = { run: (model: string, input: unknown) => Promise<unknown> };

/**
 * «Cargar con una foto».
 * - POST multipart (business + fotos): lee las fotos con Workers AI y devuelve la tabla. No guarda nada.
 * - PUT JSON (business + rows): crea los servicios con la sesión de quien está en el panel (nunca service role).
 * Solo para el equipo de la tienda o Mats (is_member). Máximo 10 lecturas por tienda por día.
 */
async function member(business: string) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims) return { supabase, ok: false };
  const { data } = await supabase.rpc("is_member", { p_business: business });
  return { supabase, ok: Boolean(data) };
}

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const business = String(form?.get("business") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(business)) return Response.json({ error: "Falta la tienda." }, { status: 400 });
  const files = (form?.getAll("photo") ?? []).filter((f): f is File => f instanceof File && f.size > 0).slice(0, MAX_PHOTOS);
  if (!files.length) return Response.json({ error: "Subí al menos una foto." }, { status: 400 });
  if (files.some((f) => f.size > 4_000_000 || !/^image\//.test(f.type))) return Response.json({ error: "Cada foto tiene que ser una imagen de hasta 4 MB." }, { status: 400 });

  const { supabase, ok } = await member(business);
  if (!ok) return Response.json({ error: "No tenés acceso a esta tienda." }, { status: 403 });

  // Cuenta 1 lectura por toque (aunque sean 3 fotos). -1 = ya usó las 10 de hoy.
  const { data: left, error: le } = await supabase.rpc("photo_read_take", { p_business: business });
  if (le) return Response.json({ error: "No se pudo leer la foto. Probá de nuevo." }, { status: 500 });
  if (Number(left) < 0) return Response.json({ error: "Ya usaste las 10 lecturas de hoy. Mañana vas a poder seguir, o cargalos a mano." }, { status: 429 });

  let ai: Ai | undefined;
  try {
    const { env } = await getCloudflareContext({ async: true });
    ai = (env as unknown as { AI?: Ai }).AI;
  } catch {}
  if (!ai) return Response.json({ error: "La lectura de fotos no está disponible en este momento." }, { status: 503 });

  const rows: PhotoRow[] = [];
  for (const f of files) {
    const image = `data:${f.type || "image/jpeg"};base64,${Buffer.from(await f.arrayBuffer()).toString("base64")}`;
    try {
      // Llama 4 Scout recibe la imagen dentro del mensaje.
      const out = await ai.run(MODEL as Parameters<Ai["run"]>[0], {
        messages: [{ role: "user", content: [{ type: "text", text: PROMPT }, { type: "image_url", image_url: { url: image } }] }],
        max_tokens: 2048,
        temperature: 0,
      } as never);
      rows.push(...parseReply(out));
      continue;
    } catch (e) {
      console.error("precios-foto scout", e);
    }
    // Respaldo: Llama 3.2 Vision (la primera vez pide aceptar la licencia de Meta).
    let msg = "";
    for (const agree of [false, true]) {
      try {
        if (agree) await ai.run(MODEL_FALLBACK, { prompt: "agree" });
        const out = await ai.run(MODEL_FALLBACK, { messages: [{ role: "user", content: PROMPT }], image, max_tokens: 2048, temperature: 0 });
        rows.push(...parseReply(out));
        msg = "";
        break;
      } catch (e) {
        msg = String((e as Error)?.message ?? e);
      }
    }
    if (msg) {
      console.error("precios-foto", msg);
      // detail: el motivo técnico corto, para poder ayudar si falla.
      return Response.json({ error: "No se pudo leer la foto. Probá con otra más nítida.", detail: msg.slice(0, 200) }, { status: 502 });
    }
  }
  // Sin repetidos (misma lista en 2 fotos).
  const seen = new Set<string>();
  const uniq = rows.filter((r) => {
    const k = r.nombre.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return Response.json({ rows: uniq, left: Number(left) });
}

export async function PUT(req: Request) {
  const body = SaveSchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Revisá la tabla: cada renglón necesita un nombre." }, { status: 400 });
  const { business, kind, rows } = body.data;
  const { supabase, ok } = await member(business);
  if (!ok) return Response.json({ error: "No tenés acceso a esta tienda." }, { status: 403 });
  const { data: biz } = await supabase.from("businesses").select("*").eq("id", business).single();
  if (!biz) return Response.json({ error: "No se encontró la tienda." }, { status: 404 });
  try {
    const [done, total] = await insertParsed(
      supabase,
      biz as Business,
      rows.map((r) => ({
        name: r.nombre,
        price: r.precio ?? 0,
        duration: r.duracion_min ?? 60,
        category: r.categoria || "General",
        oldPrice: r.precio_anterior ?? 0,
        // Solo fotos subidas a la carpeta de esta tienda.
        photos: r.fotos.filter((u) => u.startsWith(`${supabaseUrl}/storage/v1/object/public/media/${business}/`)),
      })),
      { kind },
    );
    revalidatePath(`/${(biz as Business).slug}`, "layout");
    return Response.json({ done, total });
  } catch {
    return Response.json({ error: "No se pudieron guardar. Probá de nuevo." }, { status: 500 });
  }
}
