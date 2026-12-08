"use client";

import Link from "next/link";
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

export function Catalog({ slug, currency, items }: { slug: string; currency: string; items: CatalogItem[] }) {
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
        <nav className="no-scrollbar sticky top-[64px] z-10 -mx-4 flex gap-2 overflow-x-auto border-b border-[var(--hair)] bg-[var(--bg)]/95 px-4 py-2.5 backdrop-blur">
          {cats.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`chip ${c === cat ? "on" : ""}`}>
              {c === "Todo" ? "Todas" : c}
            </button>
          ))}
        </nav>
      )}
      <div className="flex items-end justify-between gap-3 pt-4">
        <div className="space-y-1.5">
          <p className="eyebrow">{nServices ? "Reservá online" : "Tienda"}</p>
          <h2 className="title-grad text-[34px] leading-none">{q ? `“${sp.get("q")}”` : nServices ? "Servicios" : "Productos"}</h2>
        </div>
        <div className="pb-1">
          <span className="text-[13px] text-[var(--soft)]">
            {list.length} {nServices ? (list.length === 1 ? "servicio disponible" : "servicios disponibles") : list.length === 1 ? "producto" : "productos"}
          </span>
        </div>
      </div>

      {list.length === 0 && <p className="muted">No encontramos servicios con esa búsqueda.</p>}
      <ul className="grid grid-cols-2 gap-3">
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
          <span className="badge badge-gold absolute left-2.5 top-2.5 z-[1]">NUEVO</span>
        ) : null}
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          {item.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.image} alt="" className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <div className="ph-soft grid h-full w-full place-items-center">
              <span className="font-display text-5xl ph-letter">{item.name.trim().charAt(0).toUpperCase()}</span>
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-1 px-3 pb-3 pt-2.5">
          <h3 className="font-head line-clamp-2 text-[12.5px] font-semibold leading-[1.25] tracking-[-.005em]">{item.name}</h3>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-x-1.5 pt-1">
            <b className="font-head text-[17px] font-semibold tabular-nums text-[var(--pk)]">{formatPrice(item.price, currency)}</b>
            {item.duration && (
              <span className="flex items-center gap-1 text-[12px] font-medium text-[var(--soft)]">
                <IconClock size={15} /> {formatDuration(item.duration)}
              </span>
            )}
          </div>
          {off > 0 && (
            <div className="flex items-center justify-between gap-1.5">
              <s className="text-[12.5px] text-[var(--soft)]">{formatPrice(item.oldPrice, currency)}</s>
              <span className="flex items-center gap-1 text-[11px] text-[var(--soft)]">
                <i className="not-italic">Ahorrás</i>
                <b>{formatPrice(item.oldPrice - item.price, currency)}</b>
              </span>
            </div>
          )}
          <button
            onClick={add}
            className="mt-2 flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[var(--hair2)] text-[12.5px] font-medium text-[var(--ink)] transition hover:border-[var(--pk)]"
          >
            <IconCart size={17} className="brand" /> Agregar al carrito
          </button>
        </div>
      </Link>
    </li>
  );
}
