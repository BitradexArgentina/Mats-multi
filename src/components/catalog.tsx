"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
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
  const [cat, setCat] = useState("Todo");
  const [order, setOrder] = useState<"rel" | "asc" | "desc">("rel");
  const cats = ["Todo", ...new Set(items.map((i) => i.category))];

  const list = useMemo(() => {
    let l = items.filter((i) => (cat === "Todo" || i.category === cat) && (!q || norm(`${i.name} ${i.category}`).includes(q)));
    if (order === "asc") l = [...l].sort((a, b) => a.price - b.price);
    if (order === "desc") l = [...l].sort((a, b) => b.price - a.price);
    return l;
  }, [items, cat, q, order]);

  const nServices = items.filter((i) => i.kind === "service").length;
  return (
    <section id="servicios" className="scroll-mt-16 space-y-3">
      {cats.length > 2 && (
        <nav className="no-scrollbar sticky top-[64px] z-10 -mx-4 flex gap-2 overflow-x-auto bg-[#201030] px-4 pb-2.5 pt-1">
          {cats.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`chip ${c === cat ? "on" : ""}`}>
              {c === "Todo" ? "Todas" : c}
            </button>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-3.5 gap-y-2 pt-3">
        <h2 className="title-grad text-[36px] leading-none">{q ? `“${sp.get("q")}”` : nServices ? "Servicios" : "Productos"}</h2>
        <div className="flex w-full items-center justify-between gap-2.5">
          <span className="font-head flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--pk)_50%,transparent)] bg-[color-mix(in_srgb,var(--pk)_12%,transparent)] px-3.5 py-1.5 text-[13.5px] font-semibold">
            <i className="h-2 w-2 rounded-full bg-[#25d366] shadow-[0_0_8px_#25d366]" />
            {list.length} {nServices ? "servicios disponibles" : "productos"}
          </span>
          <select
            value={order}
            onChange={(e) => setOrder(e.target.value as typeof order)}
            className="h-11 rounded-xl border border-[#3d2556] bg-[#201030] px-3"
            aria-label="Ordenar"
          >
            <option value="rel">Relevancia</option>
            <option value="asc">Menor precio</option>
            <option value="desc">Mayor precio</option>
          </select>
        </div>
      </div>

      {list.length === 0 && <p className="muted">No encontramos servicios con esa búsqueda.</p>}
      <ul className="grid grid-cols-2 gap-2.5">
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
          <span className="badge absolute right-14 top-2.5 z-[1] bg-[var(--pk-d)]">-{off}%</span>
        ) : item.isNew ? (
          <span className="badge absolute left-2.5 top-2.5 z-[1] bg-[var(--pk-d)]">NUEVO</span>
        ) : null}
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          {item.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.image} alt="" className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <div className="ph-soft grid h-full w-full place-items-center">
              <span className="font-display text-5xl text-[var(--pk-d)]/60">{item.name.trim().charAt(0).toUpperCase()}</span>
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-0.5 px-2.5 pb-2 pt-[7px]">
          <h3 className="font-head line-clamp-2 text-[12.5px] font-bold leading-[1.18]">{item.name}</h3>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-x-1.5 pt-1">
            <b className="font-head text-[17px] font-bold text-[var(--pk-l)]">{formatPrice(item.price, currency)}</b>
            {item.duration && (
              <span className="flex items-center gap-1 text-[12px] font-medium text-[#cdb9ea]">
                <IconClock size={15} /> {formatDuration(item.duration)}
              </span>
            )}
          </div>
          {off > 0 && (
            <div className="flex items-center justify-between gap-1.5">
              <s className="text-[12.5px] text-white/55">{formatPrice(item.oldPrice, currency)}</s>
              <span className="flex items-center gap-1 rounded-full border border-[color-mix(in_srgb,var(--pk)_55%,transparent)] bg-[color-mix(in_srgb,var(--pk)_14%,transparent)] px-[7px] py-px text-[11px]">
                <i className="not-italic text-white/70">Ahorrás</i>
                <b>{formatPrice(item.oldPrice - item.price, currency)}</b>
              </span>
            </div>
          )}
          <button
            onClick={add}
            className="mt-1.5 flex h-9 w-full items-center justify-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--pk)_62%,transparent)] bg-[linear-gradient(color-mix(in_srgb,var(--pk)_26%,transparent),color-mix(in_srgb,var(--pk)_9%,transparent))] text-[12.5px] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,.16),0_0_14px_color-mix(in_srgb,var(--pk)_20%,transparent)]"
          >
            <IconCart size={18} /> Agregar al carrito
          </button>
        </div>
      </Link>
    </li>
  );
}
