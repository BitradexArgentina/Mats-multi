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
    <header className="sticky top-0 z-20 border-b border-white/5 bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
        <Link href={`/${slug}`} className="flex shrink-0 items-center gap-2">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={name} className="h-11 max-w-36 object-contain" />
          ) : (
            <span className="font-display text-xl leading-tight tracking-wide">{name}</span>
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
      className="field flex-1 !rounded-full !py-2.5"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/${slug}${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
      }}
    >
      <IconSearch size={18} className="muted shrink-0" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar" />
    </form>
  );
}

function CartButton({ slug }: { slug: string }) {
  const { lines } = useCart();
  const n = lines.reduce((a, l) => a + l.q, 0);
  return (
    <Link
      href={`/${slug}/carrito`}
      aria-label={`Carrito, ${n} elementos`}
      className="glow relative grid h-12 w-12 shrink-0 place-items-center rounded-full"
      style={{ background: "radial-gradient(circle at 30% 30%, color-mix(in srgb, var(--brand) 55%, #000), #120a1c)" }}
    >
      <IconCart size={24} />
      <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-neutral-600 px-1 text-xs font-bold">{n}</span>
    </Link>
  );
}
