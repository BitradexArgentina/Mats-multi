"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/admin";
import { refreshStore } from "@/lib/business";
import { hasFeature } from "@/lib/features";
import type { BookingConfig, Brand } from "@/types/db";

const Save = z.object({
  dep: z.number().int().min(0).max(100),
  hours: z.number().int().min(1).max(168),
  self: z.boolean(),
  /** Cada texto se guarda solo si viene (el dueño puede no reemplazar lo que ya tenía). */
  policy: z.string().trim().max(1000).optional(),
  policies: z.string().trim().max(1200).optional(),
  faq: z.array(z.object({ q: z.string().trim().min(1).max(120), a: z.string().trim().min(1).max(400) })).max(6).optional(),
});

/** Guarda las reglas armadas con toques: seña y plazos del turnero, política de turnos, políticas y preguntas. Solo el dueño. */
export async function saveRules(slug: string, input: unknown): Promise<{ ok: boolean; error?: string }> {
  const d = Save.safeParse(input);
  if (!d.success) return { ok: false, error: "Revisá los textos: alguno quedó vacío o es muy largo." };
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) return { ok: false, error: "Solo el dueño de la tienda puede cambiar las reglas." };
  const { data: cur } = await supabase.from("businesses").select("booking, brand").eq("id", biz.id).single();
  const old = ((cur?.booking ?? biz.booking) || {}) as BookingConfig;
  const booking: BookingConfig = {
    ...old,
    dep: d.data.dep,
    change_hours: d.data.hours,
    self: { ...old.self, on: d.data.self, h: d.data.hours, mv: d.data.self ? (old.self?.mv ?? true) : old.self?.mv, cx: d.data.self ? (old.self?.cx ?? true) : old.self?.cx },
    ...(d.data.policy !== undefined ? { policy: d.data.policy } : {}),
  };
  const patch: { booking: BookingConfig; brand?: Brand } = { booking };
  if (hasFeature(biz, "studio") && (d.data.policies !== undefined || d.data.faq !== undefined)) {
    const brand = ((cur?.brand ?? biz.brand) || {}) as Brand;
    patch.brand = {
      ...brand,
      studio: {
        ...brand.studio,
        ...(d.data.policies !== undefined ? { policies: d.data.policies } : {}),
        ...(d.data.faq !== undefined ? { faq: d.data.faq } : {}),
      },
    };
  }
  const { error } = await supabase.from("businesses").update(patch).eq("id", biz.id);
  if (error) return { ok: false, error: "No se pudo guardar. Probá de nuevo." };
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
  return { ok: true };
}
