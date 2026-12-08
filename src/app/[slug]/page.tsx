import { Suspense } from "react";
import { Catalog } from "@/components/catalog";
import { getBusiness, listItems } from "@/lib/business";

export default function StorePage({ params }: PageProps<"/[slug]">) {
  return (
    <Suspense fallback={<p className="muted py-6 text-sm">Cargando servicios…</p>}>
      <Store params={params} />
    </Suspense>
  );
}

const isRecent = (iso: string) => Date.now() - Date.parse(iso) < 14 * 864e5;

async function Store({ params }: Pick<PageProps<"/[slug]">, "params">) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  const items = await listItems(biz.id);
  const c = biz.contact;

  const services = items.filter((i) => i.kind === "service").length;
  const hero = biz.brand.cover ?? items.find((i) => i.media.some((m) => m.type === "image"))?.media.find((m) => m.type === "image")?.url;

  return (
    <div className="space-y-8 pb-6">
      <section className="relative -mx-4 overflow-hidden">
        <div className={`relative ${hero ? "h-[62vh] min-h-[400px] max-h-[600px]" : "h-[46vh] min-h-[340px] max-h-[460px]"}`}>
          {hero ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={hero} alt="" className="kenburns absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div className="mesh grain absolute inset-0" />
          )}
          <div className="shade absolute inset-0" />
          <div className="absolute inset-x-0 bottom-0 space-y-4 px-5 pb-7">
            {biz.brand.logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={biz.brand.logo} alt="" className="reveal h-14 w-14 rounded-full border border-white/20 object-cover" />
            )}
            <p className="eyebrow reveal text-white/70" style={{ "--d": "60ms" } as React.CSSProperties}>
              {services > 0 ? `${services} servicios · Turnos online` : "Tienda online"}
            </p>
            <h1 className="font-display reveal text-[2.9rem] leading-[.95] text-white" style={{ "--d": "120ms" } as React.CSSProperties}>
              {biz.name}
            </h1>
            {biz.brand.welcome && (
              <p className="reveal max-w-md text-[15px] leading-relaxed text-white/75" style={{ "--d": "180ms" } as React.CSSProperties}>
                {biz.brand.welcome}
              </p>
            )}
            <div className="reveal flex flex-wrap items-center gap-2 pt-1" style={{ "--d": "240ms" } as React.CSSProperties}>
              <a href="#servicios" className="rounded-full bg-white px-5 py-3 text-sm font-bold text-black">
                Reservar turno
              </a>
              {c.whatsapp && (
                <a className="pill glass" href={`https://wa.me/${c.whatsapp}`} target="_blank" rel="noopener">
                  WhatsApp
                </a>
              )}
              {c.instagram && (
                <a className="pill glass" href={`https://instagram.com/${c.instagram}`} target="_blank" rel="noopener">
                  Instagram
                </a>
              )}
              {(c.maps || c.address) && (
                <a
                  className="pill glass"
                  href={c.maps ?? `https://www.google.com/maps/search/${encodeURIComponent(c.address ?? "")}`}
                  target="_blank"
                  rel="noopener"
                >
                  Cómo llegar
                </a>
              )}
            </div>
          </div>
        </div>
      </section>
      <Suspense>
        <Catalog
          slug={biz.slug}
          currency={biz.currency}
          items={items.map((i) => ({
            id: i.id,
            kind: i.kind,
            name: i.name,
            category: i.category,
            price: Number(i.price),
            oldPrice: Number(i.old_price),
            duration: i.duration_min,
            depositPct: i.deposit_pct,
            image: i.media.find((m) => m.type === "image")?.url,
            isNew: isRecent(i.created_at),
            sort: i.sort,
          }))}
        />
      </Suspense>
    </div>
  );
}
