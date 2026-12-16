import { getBusiness } from "@/lib/business";

/** App instalable del panel de cada tienda (como la de Luciana): abre directo en su panel. */
export async function GET(_req: Request, ctx: RouteContext<"/[slug]/admin/manifest">) {
  const { slug } = await ctx.params;
  const biz = await getBusiness(slug);
  const logo = biz.brand?.logo;
  const icons = [
    { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
  ];
  const body = {
    id: `/${slug}/admin`,
    name: `${biz.name} · Panel`,
    short_name: biz.name.slice(0, 12),
    description: `Panel de ${biz.name} en Multi Mats`,
    start_url: `/${slug}/admin`,
    scope: "/",
    display: "standalone",
    background_color: "#090807",
    theme_color: "#090807",
    icons: logo?.startsWith("https://") ? [...icons, { src: logo, sizes: "512x512", type: "image/webp", purpose: "any" }] : icons,
  };
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=300" },
  });
}
