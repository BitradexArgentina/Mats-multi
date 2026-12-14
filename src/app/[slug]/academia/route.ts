import { cookies } from "next/headers";
import { academiaHtml, academiaOn } from "@/lib/academia";
import { getBusiness, listItems, matsOffer, planDefaults } from "@/lib/business";
import { daysLeft, isLive } from "@/lib/features";
import { nextPlan } from "@/lib/plan-sales";
import { createClient } from "@/lib/supabase/server";

type AcaPlan = { trial: boolean; live: boolean; left: number; grace: number; early: number; label: string; month: number; list: number; founder: number; go: string; up: { label: string; price: number; adds: string[]; more: number } | null };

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
      const [{ data: q }, offer, plans] = await Promise.all([supabase.rpc("abono_quote", { p_business: biz.id }), matsOffer(), planDefaults()]);
      const tier = String(q?.tier ?? "pro");
      const up = nextPlan(tier, (q?.plans ?? {}) as Parameters<typeof nextPlan>[1], plans as Record<string, readonly string[]>);
      plan = {
        trial: biz.plan === "free",
        live: isLive(biz),
        left,
        grace: offer.grace,
        early: offer.early,
        label: q?.plans?.[tier]?.label ?? "",
        month: Number(q?.month ?? 0),
        list: Number(q?.list ?? 0),
        founder: Boolean(q?.founder) && Number(q?.fpct ?? 0) > 0 ? Number(q?.fpct) : 0,
        go: `/${biz.slug}/admin/cuenta#plan`,
        up: up ? { label: up.label, price: up.price, adds: up.adds.slice(0, 6), more: Math.max(0, up.adds.length - 6) } : null,
      };
    }
  }
  const items = await listItems(biz.id);
  return new Response(academiaHtml(biz, items, url.origin, staff, plan), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
  });
}
