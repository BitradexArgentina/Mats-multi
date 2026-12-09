import { academiaHtml, academiaOn } from "@/lib/academia";
import { getBusiness, listItems } from "@/lib/business";

/** Academia + campus de la tienda (/[slug]/academia). Solo si Mats se la habilitó y la tienda está activa. */
export async function GET(req: Request, { params }: RouteContext<"/[slug]/academia">) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  const url = new URL(req.url);
  if (!academiaOn(biz)) return Response.redirect(new URL(`/${biz.slug}`, url), 302);
  const items = await listItems(biz.id);
  return new Response(academiaHtml(biz, items, url.origin), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
  });
}
