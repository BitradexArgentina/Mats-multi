import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AddProduct, Turnero } from "@/components/turnero";
import { getBusiness, getItem } from "@/lib/business";
import { formatDuration, formatPrice } from "@/lib/format";
import { deposit } from "@/lib/slots";

export default function ItemPage({ params }: PageProps<"/[slug]/s/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm opacity-60">Cargando…</p>}>
      <ItemDetail params={params} />
    </Suspense>
  );
}

async function ItemDetail({ params }: Pick<PageProps<"/[slug]/s/[id]">, "params">) {
  const { slug, id } = await params;
  const biz = await getBusiness(slug);
  const item = await getItem(biz.id, id);
  if (!item) notFound();

  const pct = item.deposit_pct ?? biz.booking.dep ?? 30;
  const image = item.media.find((m) => m.type === "image")?.url;
  const isService = item.kind === "service" && item.duration_min;

  return (
    <article className="space-y-5">
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="aspect-[4/3] w-full rounded-2xl object-cover" />
      )}
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">{item.name}</h1>
        {item.category && <p className="text-sm opacity-60">{item.category}</p>}
        {isService && <p className="text-sm opacity-80">Duración: {formatDuration(item.duration_min!)}</p>}
        {item.descr && <p className="whitespace-pre-line opacity-80">{item.descr}</p>}
      </div>
      <div>
        <p className="text-2xl font-semibold" style={{ color: "var(--brand)" }}>
          {formatPrice(item.price, biz.currency)}
          {item.old_price > item.price && (
            <s className="ml-2 text-base opacity-50">{formatPrice(item.old_price, biz.currency)}</s>
          )}
        </p>
        {isService && pct > 0 && (
          <p className="text-sm opacity-70">Reservás con {formatPrice(deposit(item.price, pct), biz.currency)} de seña</p>
        )}
      </div>
      {isService ? (
        <Turnero
          slug={biz.slug}
          tz={biz.tz}
          config={biz.booking}
          item={{ id: item.id, name: item.name, price: Number(item.price), duration: item.duration_min!, depositPct: item.deposit_pct, image }}
        />
      ) : (
        <AddProduct slug={biz.slug} item={{ id: item.id, name: item.name, price: Number(item.price), image }} />
      )}
    </article>
  );
}
