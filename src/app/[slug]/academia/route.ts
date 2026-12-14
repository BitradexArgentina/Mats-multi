import { cookies } from "next/headers";
import { academiaHtml, academiaOn } from "@/lib/academia";
import { getBusiness, listItems } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";

/** Academia + campus de la tienda (/[slug]/academia). Solo si Mats se la habilitó y la tienda está activa. */
export async function GET(req: Request, { params }: RouteContext<"/[slug]/academia">) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  const url = new URL(req.url);
  if (!academiaOn(biz)) return Response.redirect(new URL(`/${biz.slug}`, url), 302);
  // ¿Entra el dueño con la sesión de su panel? Solo se consulta si hay sesión del panel.
  let staff = false;
  if ((await cookies()).getAll().some((c) => /^sb-.+-auth-token/.test(c.name))) {
    const { data } = await (await createClient()).rpc("is_owner", { p_business: biz.id });
    staff = Boolean(data);
  }
  const items = await listItems(biz.id);
  return new Response(academiaHtml(biz, items, url.origin, staff), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
  });
}
