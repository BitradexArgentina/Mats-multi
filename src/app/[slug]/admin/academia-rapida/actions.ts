"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/admin";
import { hasFeature } from "@/lib/features";
import { supabaseUrl } from "@/lib/supabase/env";

const s = (n: number) => z.string().trim().max(n);
const Save = z.object({
  site: z.object({ kick: s(60), t1: s(60), acc: s(60), q: s(90), about: s(800), tv: s(140), areas: s(600), bens: s(600), tiles: s(400), steps: s(500), nums: s(200), faqs: s(2000), trust: s(80) }),
  meses: z.number().int().min(1).max(60),
  senia: z.number().int().min(0).max(100),
  passPct: z.number().int().min(0).max(100),
  ban: z.string().max(400).optional(),
});

/**
 * Guarda la portada y las reglas de la academia (mismos campos que Panel → Sitio y Cobros).
 * Nunca toca datos bancarios ni Mercado Pago. Solo el dueño, con su sesión.
 */
export async function saveAcademia(slug: string, input: unknown): Promise<{ ok: boolean; error?: string }> {
  const d = Save.safeParse(input);
  if (!d.success) return { ok: false, error: "Revisá los textos: alguno es muy largo." };
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) return { ok: false, error: "Solo el dueño puede cambiar la academia." };
  if (!hasFeature(biz, "academia")) return { ok: false, error: "Esta tienda no tiene la academia activada." };
  const { data: cfg } = await supabase.from("academia_cfg").select("val").eq("business_id", biz.id).eq("key", "state").maybeSingle();
  const state = (cfg?.val ?? {}) as { site?: Record<string, unknown>; pay?: Record<string, unknown> } & Record<string, unknown>;
  // El banner solo puede ser una foto subida a la carpeta de esta tienda.
  const ban = d.data.ban && d.data.ban.startsWith(`${supabaseUrl}/storage/v1/object/public/media/${biz.id}/`) ? d.data.ban : undefined;
  const site = { ...(state.site ?? {}), ...d.data.site, ...(ban ? { ban } : {}) };
  const pay = { ...(state.pay ?? {}), meses: d.data.meses, senia: d.data.senia, passPct: d.data.passPct };
  const { error } = await supabase.from("academia_cfg").upsert({ business_id: biz.id, key: "state", val: { ...state, site, pay }, updated_at: new Date().toISOString() });
  if (error) return { ok: false, error: "No se pudo guardar. Probá de nuevo." };
  revalidatePath(`/${slug}`, "layout");
  return { ok: true };
}
