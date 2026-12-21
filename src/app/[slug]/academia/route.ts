import { cookies } from "next/headers";
import { academiaHtml, academiaOn } from "@/lib/academia";
import { getBusiness, listItems, matsOffer, planMeta } from "@/lib/business";
import { daysLeft, isLive } from "@/lib/features";
import { createClient } from "@/lib/supabase/server";
import { waLink } from "@/lib/whatsapp";

type AcaPlan = { trial: boolean; live: boolean; left: number; grace: number; early: number; label: string; month: number; list: number; founder: boolean; mp: boolean; wa: string; go: string };

/** Academia + campus de la tienda (/[slug]/academia). Solo si Mats se la habilitó y la tienda está activa. */
export async function GET(req: Request, { params }: RouteContext<"/[slug]/academia">) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  const url = new URL(req.url);
  if (!academiaOn(biz)) return Response.redirect(new URL(`/${biz.slug}`, url), 302);
  // ¿Entra el dueño con la sesión de su panel? Solo se consulta si hay sesión del panel.
  let staff = false;
  let plan: AcaPlan | null = null;
  if ((await cookies()).getAll().some((c) => /^sb-.+-auth-token/.test(c.name))) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("is_owner", { p_business: biz.id });
    staff = Boolean(data);
    // Cartel del plan en el panel de la academia (igual que en el panel de la tienda), solo para el dueño.
    const left = daysLeft(biz);
    if (staff && left != null && biz.plan !== "gratis" && (biz.plan === "free" || left <= 5 || !isLive(biz))) {
      const [{ data: q }, offer] = await Promise.all([supabase.rpc("abono_quote", { p_business: biz.id }), matsOffer()]);
      const tier = String(q?.tier ?? "pro");
      const label = q?.plans?.[tier]?.label ?? "Multi Mats";
      plan = {
        trial: biz.plan === "free",
        live: isLive(biz),
        left,
        grace: offer.grace,
        early: offer.early,
        label,
        month: Number(q?.month ?? 0),
        list: Number(q?.list ?? 0),
        founder: Boolean(q?.founder) && Number(q?.fpct ?? 0) > 0,
        mp: offer.mp,
        wa: offer.wa ? waLink(offer.wa, `¡Hola Multi Mats! Soy de ${biz.name} (/${biz.slug}). Quiero activar mi plan ${label}.`) : "",
        go: `/${biz.slug}/admin/cuenta#plan`,
      };
    }
  }
  const [items, meta] = await Promise.all([listItems(biz.id), planMeta()]);
  // Límite de cursos: el de la tienda, o los que trae su plan + los adicionales (igual que la base).
  const incl = Number(meta[biz.tier || "pro"]?.courses ?? 0) + Number(biz.extra_courses ?? 0);
  const max_courses = biz.max_courses == null ? null : Math.max(biz.max_courses, incl);
  return new Response(academiaHtml({ ...biz, max_courses }, items, url.origin, staff, plan), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
  });
}
