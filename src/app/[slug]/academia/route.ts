import { cookies } from "next/headers";
import { academiaHtml, academiaOn } from "@/lib/academia";
import { getBusiness, listItems, matsOffer } from "@/lib/business";
import { daysLeft, isLive } from "@/lib/features";
import { createClient } from "@/lib/supabase/server";

type AcaPlan = { trial: boolean; live: boolean; left: number; grace: number; early: number; founder: number; go: string };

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
    if (staff && left != null && (biz.plan === "free" || left <= 5 || !isLive(biz))) {
      const offer = await matsOffer();
      plan = {
        trial: biz.plan === "free",
        live: isLive(biz),
        left,
        grace: offer.grace,
        early: offer.early,
        // Precio fundador solo si quedan lugares (el detalle exacto está en Mi cuenta → Plan).
        founder: offer.fpct > 0 && offer.left > 0 ? offer.fpct : 0,
        go: `/${biz.slug}/admin/cuenta#plan`,
      };
    }
  }
  const items = await listItems(biz.id);
  return new Response(academiaHtml(biz, items, url.origin, staff, plan), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
  });
}
