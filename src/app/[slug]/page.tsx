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

  return (
    <div className="space-y-5 pt-4">
      {biz.brand.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={biz.brand.cover} alt="" className="aspect-[5/2] w-full rounded-3xl object-cover" />
      )}
      {biz.brand.welcome && <p className="muted">{biz.brand.welcome}</p>}
      {(c.whatsapp || c.instagram || c.address) && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto text-sm">
          {c.whatsapp && (
            <a className="chip" href={`https://wa.me/${c.whatsapp}`} target="_blank" rel="noopener">
              WhatsApp
            </a>
          )}
          {c.instagram && (
            <a className="chip" href={`https://instagram.com/${c.instagram}`} target="_blank" rel="noopener">
              Instagram
            </a>
          )}
          {(c.maps || c.address) && (
            <a
              className="chip"
              href={c.maps ?? `https://www.google.com/maps/search/${encodeURIComponent(c.address ?? "")}`}
              target="_blank"
              rel="noopener"
            >
              Ubicación
            </a>
          )}
        </div>
      )}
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
