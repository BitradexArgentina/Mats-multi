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
    <header className="glass sticky top-0 z-20 border-b border-white/[.06]">
      <div className="mx-auto flex h-[60px] max-w-3xl items-center gap-3 px-4">
        <Link href={`/${slug}`} className="flex min-w-0 shrink-0 items-center gap-2">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={name} className="h-9 max-w-32 object-contain" />
          ) : (
            <span className="font-display truncate text-xl">{name}</span>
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
      className="hairline ml-auto flex h-10 min-w-0 max-w-56 flex-1 items-center gap-2 rounded-full bg-white/[.04] px-3"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/${slug}${q.trim() ? `?q=${encodeURIComponent(q.trim())}#servicios` : ""}`);
      }}
    >
      <IconSearch size={16} className="muted shrink-0" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar" className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-white/40" />
    </form>
  );
}

function CartButton({ slug }: { slug: string }) {
  const { lines } = useCart();
  const n = lines.reduce((a, l) => a + l.q, 0);
  return (
    <Link href={`/${slug}/carrito`} aria-label={`Carrito, ${n} elementos`} className="hairline relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/[.04]">
      <IconCart size={19} />
      {n > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--brand)] px-1 text-[11px] font-bold">{n}</span>
      )}
    </Link>
  );
}
