import { redirect } from "next/navigation";
import { cache } from "react";
import { getBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import type { Perm } from "@/lib/perms";

/** Negocio + cliente de Supabase si quien entra es del equipo; si no, login o error. */
export const requireMember = cache(async function requireMember(slug: string) {
  const biz = await getBusiness(slug);
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims) redirect(`/login?next=/${slug}/admin`);
  const [{ data: member }, { data: owner }, { data: me }] = await Promise.all([
    supabase.rpc("is_member", { p_business: biz.id }),
    supabase.rpc("is_owner", { p_business: biz.id }),
    supabase.from("business_members").select("perms, role").eq("business_id", biz.id).eq("user_id", String(claims.claims.sub)).maybeSingle(),
  ]);
  const perms = (me?.perms ?? {}) as Record<string, boolean>;
  /** Permiso del equipo: el dueño (y Mats) ve todo; un invitado solo lo que le habilitaron. */
  const can = (k: Perm) => Boolean(owner) || perms[k] !== false;
  /** Dueño real (no Mats): el único que ve y cambia los medios de pago. */
  const payOwner = me?.role === "owner";
  return { biz, supabase, member: Boolean(member), owner: Boolean(owner), payOwner, can };
});

export { PERMS, type Perm } from "@/lib/perms";

/** Lee un campo de texto de un formulario. */
export const txt = (f: FormData, k: string, max = 500) => String(f.get(k) ?? "").trim().slice(0, max);
export const num = (f: FormData, k: string, min: number, max: number, fallback: number) => {
  const n = Number(String(f.get(k) ?? "").replace(",", "."));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
export const color = (f: FormData, k: string) => {
  const v = txt(f, k, 7);
  return /^#[0-9a-fA-F]{6}$/.test(v) ? v : undefined;
};
export const url = (f: FormData, k: string) => {
  const v = txt(f, k, 1000);
  // https externos o las imágenes propias de Mats (/brand/…) que traen las tiendas nuevas.
  return /^https:\/\//.test(v) || /^\/brand\/[\w.-]+$/.test(v) ? v : undefined;
};
