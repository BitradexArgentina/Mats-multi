import Link from "next/link";
import { Suspense } from "react";
import { getBusiness, listItems } from "@/lib/business";
import { formatPrice } from "@/lib/format";

export default function StorePage({ params }: PageProps<"/[slug]">) {
  return (
    <Suspense fallback={<p className="text-sm opacity-60">Cargando servicios…</p>}>
      <Catalog params={params} />
    </Suspense>
  );
}

async function Catalog({ params }: Pick<PageProps<"/[slug]">, "params">) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  const items = await listItems(biz.id);

  return (
    <section className="space-y-6">
      {biz.brand.welcome && <p className="opacity-80">{biz.brand.welcome}</p>}
      {items.length === 0 && <p className="text-sm opacity-60">Todavía no hay servicios cargados.</p>}
      <ul className="grid gap-4 sm:grid-cols-2">
        {items.map((it) => (
          <li key={it.id} className="rounded-xl border border-current/10 p-4">
            <Link href={`/${biz.slug}/s/${it.id}`} className="block space-y-1">
              <h2 className="font-medium">{it.name}</h2>
              {it.short && <p className="text-sm opacity-70">{it.short}</p>}
              <p className="text-sm" style={{ color: "var(--brand)" }}>
                {it.duration_min ? `${it.duration_min} min · ` : ""}
                {formatPrice(it.price, biz.currency)}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
