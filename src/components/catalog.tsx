"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { formatDuration, formatPrice } from "@/lib/format";
import { useCart } from "./cart";
import { IconClock } from "./icons";
import { Placeholder } from "./placeholder";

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

  return (
    <section id="servicios" className="scroll-mt-16 space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow brand">{q ? "Resultados" : "Reservá online"}</p>
          <h2 className="font-display text-4xl">{q ? `“${sp.get("q")}”` : "Servicios"}</h2>
        </div>
        <select
          value={order}
          onChange={(e) => setOrder(e.target.value as typeof order)}
          className="pill bg-transparent !pr-2"
          aria-label="Ordenar"
        >
          <option value="rel">Destacados</option>
          <option value="asc">Menor precio</option>
          <option value="desc">Mayor precio</option>
        </select>
      </div>

      {cats.length > 2 && (
        <div className="glass sticky top-[60px] z-10 -mx-4 flex gap-2 overflow-x-auto px-4 py-2 no-scrollbar">
          {cats.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`pill ${c === cat ? "on" : ""}`}>
              {c}
            </button>
          ))}
        </div>
      )}

      {list.length === 0 && <p className="muted">No encontramos servicios con esa búsqueda.</p>}
      <ul className="grid grid-cols-2 gap-3">
        {list.map((i, n) => (
          <ItemCard key={i.id} slug={slug} currency={currency} item={i} featured={n === 0 && list.length > 2 && !q} delay={n * 60} />
        ))}
      </ul>
    </section>
  );
}

function ItemCard({ slug, currency, item, featured, delay }: { slug: string; currency: string; item: CatalogItem; featured: boolean; delay: number }) {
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
    <li className={`reveal ${featured ? "col-span-2" : ""}`} style={{ "--d": `${delay}ms` } as React.CSSProperties}>
      <Link
        href={href}
        className={`lift hairline group relative block overflow-hidden rounded-[22px] ${featured ? "aspect-[16/11]" : "aspect-[4/5]"}`}
      >
        {item.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
        ) : (
          <Placeholder name={item.name} className="absolute inset-0" />
        )}
        <div className="shade absolute inset-0" />

        <div className="absolute left-3 right-3 top-3 flex items-start justify-between gap-2">
          {off > 0 ? (
            <span className="badge glass !text-[11px]">-{off}%</span>
          ) : item.isNew ? (
            <span className="badge glass !text-[11px] tracking-widest">NUEVO</span>
          ) : (
            <span />
          )}
          {item.duration && (
            <span className="badge glass flex items-center gap-1 !text-[11px] !font-semibold">
              <IconClock size={13} /> {formatDuration(item.duration)}
            </span>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 flex items-end gap-2 p-3.5">
          <div className="min-w-0 flex-1">
            <p className="eyebrow text-white/60 !text-[10px]">{item.category}</p>
            <h3 className={`font-display leading-[1.05] text-white line-clamp-2 ${featured ? "text-3xl" : "text-[1.3rem]"}`}>{item.name}</h3>
            <p className="mt-1 flex items-baseline gap-2">
              <b className="text-[15px] text-white">{formatPrice(item.price, currency)}</b>
              {off > 0 && featured && <s className="text-xs text-white/45">{formatPrice(item.oldPrice, currency)}</s>}
            </p>
          </div>
          <button
            onClick={add}
            aria-label={item.kind === "service" ? `Reservar ${item.name}` : `Agregar ${item.name}`}
            className={`grid shrink-0 ${featured ? "h-11 w-11" : "h-9 w-9"} place-items-center rounded-full bg-white text-xl font-light text-black transition group-hover:scale-110`}
          >
            +
          </button>
        </div>
      </Link>
    </li>
  );
}
