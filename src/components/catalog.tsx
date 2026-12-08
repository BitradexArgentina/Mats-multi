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
  const [cat, setCat] = useState("Todas");
  const [order, setOrder] = useState<"rel" | "asc" | "desc">("rel");
  const cats = ["Todas", ...new Set(items.map((i) => i.category))];

  const list = useMemo(() => {
    let l = items.filter((i) => (cat === "Todas" || i.category === cat) && (!q || norm(`${i.name} ${i.category}`).includes(q)));
    if (order === "asc") l = [...l].sort((a, b) => a.price - b.price);
    if (order === "desc") l = [...l].sort((a, b) => b.price - a.price);
    return l;
  }, [items, cat, q, order]);

  return (
    <section className="space-y-5">
      {cats.length > 2 && (
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4">
          {cats.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`chip ${c === cat ? "on" : ""}`}>
              {c}
            </button>
          ))}
        </div>
      )}
      <h1 className="font-display text-5xl">{q ? `“${sp.get("q")}”` : "Servicios"}</h1>
      <div className="flex items-center justify-between gap-3">
        <span className="chip flex items-center gap-2 !font-semibold">
          <i className="h-2.5 w-2.5 rounded-full bg-[var(--ok)]" />
          {list.length} {list.length === 1 ? "servicio disponible" : "servicios disponibles"}
        </span>
        <select
          value={order}
          onChange={(e) => setOrder(e.target.value as typeof order)}
          className="card-soft !rounded-2xl bg-transparent px-4 py-2.5"
          aria-label="Ordenar"
        >
          <option value="rel">Relevancia</option>
          <option value="asc">Menor precio</option>
          <option value="desc">Mayor precio</option>
        </select>
      </div>
      {list.length === 0 && <p className="muted">No encontramos servicios con esa búsqueda.</p>}
      <ul className="grid grid-cols-2 gap-3 sm:gap-4">
        {list.map((i) => (
          <ItemCard key={i.id} slug={slug} currency={currency} item={i} />
        ))}
      </ul>
    </section>
  );
}

function ItemCard({ slug, currency, item }: { slug: string; currency: string; item: CatalogItem }) {
  const router = useRouter();
  const cart = useCart();
  const off = item.oldPrice > item.price && item.price > 0 ? Math.round((1 - item.price / item.oldPrice) * 100) : 0;
  const href = `/${slug}/s/${item.id}`;

  return (
    <li className="card glow flex flex-col overflow-hidden">
      <Link href={href} className="relative block aspect-[4/3] bg-[var(--card2)]">
        {item.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image} alt="" className="h-full w-full object-cover" loading="lazy" />
        )}
        {item.isNew && !off && (
          <span className="badge absolute left-3 top-3 border border-[var(--line)] bg-[color-mix(in_srgb,var(--brand)_45%,#000)]">NUEVO</span>
        )}
        {off > 0 && <span className="badge absolute right-3 top-3 bg-black/70">-{off}%</span>}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <Link href={href} className="font-extrabold leading-tight sm:text-lg">
          {item.name}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <b className="text-xl text-[color-mix(in_srgb,currentColor_60%,transparent)] sm:text-2xl">{formatPrice(item.price, currency)}</b>
          {item.duration && (
            <span className="muted flex items-center gap-1 text-xs font-semibold sm:text-sm">
              <IconClock size={16} />
              {formatDuration(item.duration)}
            </span>
          )}
        </div>
        {off > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
            <s className="muted">{formatPrice(item.oldPrice, currency)}</s>
            <span className="rounded-full border border-white/15 px-2 py-0.5">
              Ahorrás <b>{formatPrice(item.oldPrice - item.price, currency)}</b>
            </span>
          </div>
        )}
        <button
          className="btn btn-outline mt-auto !py-2.5 !text-sm sm:!text-base"
          onClick={() => {
            if (item.kind === "product") {
              cart.add({ id: item.id, name: item.name, kind: "product", price: item.price, duration: null, depositPct: null, image: item.image });
              router.push(`/${slug}/carrito`);
            } else router.push(`${href}#turnero`);
          }}
        >
          <IconCart size={18} />
          Agregar al carrito
        </button>
      </div>
    </li>
  );
}
