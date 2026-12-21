import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createClient } from "@/lib/supabase/server";

/** Lo mínimo de Workers AI que usamos. */
export type Ai = { run: (model: string, input: unknown) => Promise<unknown> };

/** Sesión de quien está en el panel + si es del equipo de la tienda o Mats (is_member). Nunca service role. */
export async function member(business: string) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims) return { supabase, ok: false };
  const { data } = await supabase.rpc("is_member", { p_business: business });
  return { supabase, ok: Boolean(data) };
}

/** El binding AI de Cloudflare (undefined fuera de Cloudflare). */
export async function getAi(): Promise<Ai | undefined> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return (env as unknown as { AI?: Ai }).AI;
  } catch {
    return undefined;
  }
}

/** Texto de la respuesta de un modelo de Workers AI. */
export const replyText = (out: unknown) => {
  if (typeof out === "string") return out;
  const r = (out as { response?: unknown } | null)?.response;
  return typeof r === "string" ? r : r == null ? "" : JSON.stringify(r);
};
