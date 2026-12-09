"use client";

import Link from "next/link";
import { PhotoWaves, ServiceArt } from "./service-art";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { formatDuration, formatPrice } from "@/lib/format";
import { useCart } from "./cart";
import { IconCart, IconClock } from "./icons";

export type CatalogItem = {
  id: string;
  kind: "service" | "product";
  name: string;
  category: string;
  price: number;
  oldPrice: number;
  duration: number | null;
  depositPct: number | null;
  image?: string;
  isNew: boolean;
  sort: number;
};

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function Catalog({
  slug,
  currency,
  items,
  eyebrow,
  title,
}: {
  slug: string;
  currency: string;
  items: CatalogItem[];
  eyebrow: string;
  title: string;
}) {
  const sp = useSearchParams();
  const q = norm(sp.get("q") ?? "");
  const router = useRouter();
  const cat = sp.get("cat") ?? "Todo";
  const setCat = (c: string) => {
    const u = new URLSearchParams(sp);
    if (c === "Todo") u.delete("cat");
    else u.set("cat", c);
    router.replace(`?${u}`, { scroll: false });
  };
    const cats = ["Todo", ...new Set(items.map((i) => i.category))];

  const list = useMemo(() => {
    const l = items.filter((i) => (cat === "Todo" || i.category === cat) && (!q || norm(`${i.name} ${i.category}`).includes(q)));
    return l;
  }, [items, cat, q]);

  const nServices = items.filter((i) => i.kind === "service").length;
  return (
    <section id="servicios" className="scroll-mt-16 space-y-3">
      {cats.length > 2 && (
        <nav className="no-scrollbar sticky top-[64px] z-10 -mx-4 flex gap-2 overflow-x-auto glass border-b border-[var(--hair)] px-4 py-2.5">
          {cats.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`chip ${c === cat ? "on" : ""}`}>
              {c === "Todo" ? "Todas" : c}
            </button>
          ))}
        </nav>
      )}
      <div className="flex items-end justify-between gap-3 pt-4">
        <div className="space-y-1.5">
          <p className="eyebrow">{eyebrow}</p>
          <h2 className="title-grad text-[34px] leading-none">{q ? `“${sp.get("q")}”` : title}</h2>
        </div>
        <div className="pb-1">
          <span className="text-[13px] text-[var(--soft)]">
            {list.length} {nServices ? (list.length === 1 ? "servicio disponible" : "servicios disponibles") : list.length === 1 ? "producto" : "productos"}
          </span>
        </div>
      </div>

      {list.length === 0 && (
        <p className="muted">{items.length === 0 ? "Pronto vas a ver acá todo lo que ofrecemos." : "No encontramos nada con esa búsqueda."}</p>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
        {list.map((i, n) => (
          <ItemCard key={i.id} slug={slug} currency={currency} item={i} delay={Math.min(n, 8) * 50} />
        ))}
      </ul>
    </section>
  );
}

function ItemCard({ slug, currency, item, delay }: { slug: string; currency: string; item: CatalogItem; delay: number }) {
  const router = useRouter();
  const cart = useCart();
  const off = item.oldPrice > item.price && item.price > 0 ? Math.round((1 - item.price / item.oldPrice) * 100) : 0;
  const href = `/${slug}/s/${item.id}`;

  function add(e: React.MouseEvent) {
    e.preventDefault();
    if (item.kind === "product") {
      cart.add({ id: item.id, name: item.name, kind: "product", price: item.price, duration: null, depositPct: null, image: item.image });
      router.push(`/${slug}/carrito`);
    } else router.push(`${href}#turnero`);
  }

  return (
    <li className="reveal" style={{ "--d": `${delay}ms` } as React.CSSProperties}>
      <Link href={href} className="card lift relative flex h-full flex-col overflow-hidden">
        {off > 0 ? (
          <span className="badge badge-gold absolute right-2.5 top-2.5 z-[1]">-{off}%</span>
        ) : item.isNew ? (
          <span className="badge badge-new absolute left-2.5 top-2.5 z-[1]">NUEVO</span>
        ) : null}
        <div className="editorial relative aspect-[4/3] w-full overflow-hidden border-b border-[var(--gold-soft)]">
          {item.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <>
              <img src={item.image} alt="" className="h-full w-full object-cover" loading="lazy" />
              <PhotoWaves seed={item.id} className="absolute inset-x-0 bottom-0 h-1/2 w-full" />
            </>
          ) : (
            <ServiceArt name={item.name} category={item.category} seed={item.id} className="h-full w-full" />
          )}
        </div>
        <div className="flex flex-1 flex-col px-3 pb-3 pt-2.5">
          <h3 className="font-head line-clamp-2 min-h-[2.5em] text-[13.5px] font-semibold leading-[1.25] tracking-[-.005em] text-[var(--ink)]">{item.name}</h3>
          <span className="mt-1 flex h-4 items-center gap-1 text-[11.5px] font-medium text-[var(--soft)]">
            {item.duration ? (
              <>
                <IconClock size={13} className="brand" /> {formatDuration(item.duration)}
              </>
            ) : null}
          </span>
          <div className="mt-auto flex items-baseline justify-between gap-1.5 pt-2">
            <b className="price text-[19px] leading-none">{formatPrice(item.price, currency)}</b>
            {off > 0 && <s className="text-[11.5px] text-[var(--soft)]">{formatPrice(item.oldPrice, currency)}</s>}
          </div>
          {off > 0 && (
            <span className="mt-1 text-[11px] text-[var(--soft)]">
              Ahorrás <b className="text-[var(--pk-l)]">{formatPrice(item.oldPrice - item.price, currency)}</b>
            </span>
          )}
          <button
            onClick={add}
            className="btn-cart mt-2.5"
          >
            <IconCart size={16} /> Agregar al carrito
          </button>
        </div>
      </Link>
    </li>
  );
}
