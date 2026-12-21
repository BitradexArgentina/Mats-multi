"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/admin";
import { BRAND_FIELDS } from "@/lib/brand-ai";
import type { Brand } from "@/types/db";

const lim = Object.fromEntries(BRAND_FIELDS.map((f) => [f.key, z.string().trim().max(f.max).optional()]));
const Body = z.object(lim);

/** Guarda los textos de la marca que el dueño revisó (solo los que mandó). Con su sesión; solo el dueño. */
export async function saveBrandTexts(slug: string, input: unknown): Promise<{ ok: boolean; error?: string }> {
  const d = Body.safeParse(input);
  if (!d.success) return { ok: false, error: "Algún texto es muy largo." };
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) return { ok: false, error: "Solo el dueño puede cambiar la marca." };
  const { data } = await supabase.from("businesses").select("brand").eq("id", biz.id).single();
  const b = ((data?.brand ?? {}) as Brand) || {};
  const v = d.data as Record<string, string | undefined>;
  const has = (k: string) => typeof v[k] === "string";
  const texts = { ...(b.texts ?? {}) };
  for (const k of ["hero_eyebrow", "cta_title", "tc_phrase", "tc_tag"]) if (has(k)) texts[k] = v[k]!;
  const brand: Brand = {
    ...b,
    texts,
    ...(has("headline") ? { headline: v.headline } : {}),
    ...(has("welcome") ? { welcome: v.welcome } : {}),
    ...(has("wkpro") ? { wkpro: v.wkpro } : {}),
    ...(has("about") ? { studio: { ...(b.studio ?? {}), about: v.about } } : {}),
  };
  const { error } = await supabase.from("businesses").update({ brand }).eq("id", biz.id);
  if (error) return { ok: false, error: "No se pudo guardar. Probá de nuevo." };
  revalidatePath(`/${slug}`, "layout");
  return { ok: true };
}
