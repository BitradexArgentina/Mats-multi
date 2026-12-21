"use server";

import { oops } from "@/lib/oops";
import { revalidatePath } from "next/cache";
import { PERMS, requireMember, txt } from "@/lib/admin";
import { hasFeature } from "@/lib/features";
import { refreshStore } from "@/lib/business";
import { MUSIC_MAX, isMusicUrl } from "@/lib/music";

const permsOf = (form: FormData) => Object.fromEntries(PERMS.map((p) => [p.key, form.get(`p_${p.key}`) === "on"]));

export async function inviteMember(slug: string, _prev: unknown, form: FormData): Promise<{ ok: boolean; error?: string }> {
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner || !hasFeature(biz, "invitados")) return { ok: false, error: "Solo el dueño puede sumar gente." };
  const { error } = await supabase.rpc("team_invite", {
    p_business: biz.id,
    p_email: txt(form, "email", 120),
    p_password: String(form.get("password") ?? ""),
    p_name: txt(form, "name", 60),
    p_perms: permsOf(form),
  });
  revalidatePath(`/${slug}/admin/cuenta`);
  if (!error) return { ok: true };
  const m = error.message;
  return {
    ok: false,
    error: m.includes("CLAVE_CORTA")
      ? "Poné una contraseña de al menos 8 caracteres."
      : m.includes("YA_ES")
        ? "Esa persona ya está en tu equipo."
        : m.includes("EMAIL")
          ? "Revisá el email."
          : m.includes("LIMITE")
            ? "Llegaste al máximo de 10 personas."
            : "No se pudo sumar. Probá de nuevo.",
  };
}

export async function setMemberPerms(slug: string, userId: string, form: FormData) {
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) await oops("NO_AUTORIZADO");
  await supabase.from("business_members").update({ perms: permsOf(form) }).eq("business_id", biz.id).eq("user_id", userId).neq("role", "owner");
  revalidatePath(`/${slug}/admin`, "layout");
}

export async function removeMember(slug: string, userId: string) {
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) await oops("NO_AUTORIZADO");
  await supabase.from("business_members").delete().eq("business_id", biz.id).eq("user_id", userId).neq("role", "owner");
  revalidatePath(`/${slug}/admin/cuenta`);
}

export async function saveMusic(slug: string, form: FormData) {
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner || !hasFeature(biz, "musica")) await oops("NO_AUTORIZADO");
  let rows: { n?: unknown; u?: unknown }[] = [];
  try {
    rows = JSON.parse(txt(form, "musics", 8000));
  } catch {}
  const musics = (Array.isArray(rows) ? rows : [])
    .map((r) => ({ n: String(r?.n ?? "").trim().slice(0, 40), u: String(r?.u ?? "").trim().slice(0, 300) }))
    .filter((r) => isMusicUrl(r.u))
    .map((r, i) => ({ n: r.n || `Playlist ${i + 1}`, u: r.u }))
    .slice(0, MUSIC_MAX);
  await supabase.from("businesses").update({ panel: { ...(biz.panel ?? {}), music: musics[0]?.u ?? "", musics } }).eq("id", biz.id);
  refreshStore(slug);
  revalidatePath(`/${slug}/admin`, "layout");
}

export async function newCalKey(slug: string) {
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner || !hasFeature(biz, "gcal")) await oops("NO_AUTORIZADO");
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const key = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  await supabase.from("cal_keys").upsert({ business_id: biz.id, key, created_at: new Date().toISOString() });
  revalidatePath(`/${slug}/admin/cuenta`);
}
