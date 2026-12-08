import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getBusiness, getItem } from "@/lib/business";
import { formatPrice } from "@/lib/format";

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
  const deposit = Math.ceil((item.price * pct) / 100);

  return (
    <article className="space-y-4">
      <h1 className="text-2xl font-semibold">{item.name}</h1>
      {item.descr && <p className="whitespace-pre-line opacity-80">{item.descr}</p>}
      <p className="text-sm opacity-70">
        {item.duration_min ? `${item.duration_min} min · ` : ""}
        {formatPrice(item.price, biz.currency)}
        {item.kind === "service" && pct > 0 && ` · seña ${formatPrice(deposit, biz.currency)}`}
      </p>
      {/* PENDIENTE (fase 2): turnero (bk_busy + agenda del negocio) y "agregar al carrito". */}
      <p className="text-sm opacity-60">La elección de día y horario llega en la fase 2.</p>
    </article>
  );
}
