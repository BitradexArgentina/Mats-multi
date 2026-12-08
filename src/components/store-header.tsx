"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useCart } from "./cart";
import { IconCart, IconSearch } from "./icons";

export function StoreHeader({ slug, name, logo }: { slug: string; name: string; logo?: string }) {
  const path = usePathname();
  // El checkout tiene su propio encabezado (como en Luciana).
  if (path.endsWith("/checkout") || path.includes("/admin")) return null;
  return (
    <header className="sticky top-0 z-20 bg-[#201030] shadow-[0_1px_0_color-mix(in_srgb,var(--pk)_22%,transparent),0_10px_30px_-18px_color-mix(in_srgb,var(--pk)_60%,transparent)]">
      <div className="mx-auto flex h-[64px] max-w-3xl items-center gap-2 px-3.5">
        <Link href={`/${slug}`} className="flex min-w-0 shrink-0 items-center gap-2">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={name} className="h-9 max-w-32 object-contain" />
          ) : (
            <span className="font-head max-w-36 text-[15px] font-bold leading-tight line-clamp-2">{name}</span>
          )}
        </Link>
        <Suspense fallback={<div className="flex-1" />}>
          <Search slug={slug} />
        </Suspense>
        <CartButton slug={slug} />
      </div>
    </header>
  );
}

function Search({ slug }: { slug: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  return (
    <form
      className="ml-auto flex h-[42px] min-w-0 max-w-56 flex-1 items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--pk)_55%,transparent)] bg-[#201030] px-3 shadow-[0_0_0_1px_color-mix(in_srgb,var(--pk)_60%,transparent),0_0_16px_color-mix(in_srgb,var(--pk)_38%,transparent)]"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/${slug}${q.trim() ? `?q=${encodeURIComponent(q.trim())}#servicios` : ""}`);
      }}
    >
      <IconSearch size={16} className="muted shrink-0" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar" className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-white/45" />
    </form>
  );
}

function CartButton({ slug }: { slug: string }) {
  const { lines } = useCart();
  const n = lines.reduce((a, l) => a + l.q, 0);
  return (
    <Link href={`/${slug}/carrito`} aria-label={`Carrito, ${n} elementos`} className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[color-mix(in_srgb,var(--pk)_70%,transparent)] bg-[color-mix(in_srgb,var(--pk)_22%,#0e0614)] text-white shadow-[0_0_16px_color-mix(in_srgb,var(--pk)_60%,transparent)]">
      <IconCart size={19} />
      {n > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--pk)] px-1 text-[11px] font-bold">{n}</span>
      )}
    </Link>
  );
}
