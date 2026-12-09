"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { BrandLogo } from "./brand-logo";
import { useCart } from "./cart";
import type { Contact } from "@/types/db";
import { IconCal, IconCart, IconPin, IconSearch, IconStore, IconWhatsApp } from "./icons";

export function StoreHeader({ slug, name, logo, cats = [], contact = {} }: { slug: string; name: string; logo?: string; cats?: string[]; contact?: Contact }) {
  const path = usePathname();
  // El checkout tiene su propio encabezado (como en Luciana).
  if (path.endsWith("/checkout") || path.includes("/admin")) return null;
  return (
    <header className="sticky top-0 z-20 glass">
      <div className="mx-auto flex h-[64px] max-w-3xl items-center lg:max-w-6xl gap-2 px-3.5">
        <Menu slug={slug} name={name} cats={cats} contact={contact} />
        <Link href={`/${slug}`} className="flex min-w-0 shrink-0 items-center gap-2">
          {logo ? (
            <BrandLogo src={logo} alt={name} className="h-12 w-auto max-w-[34vw] sm:max-w-44" />
          ) : (
            <span className="font-display title-metal max-w-36 text-[20px] font-semibold leading-[1.05] tracking-[.01em] line-clamp-2">{name}</span>
          )}
        </Link>
        <Suspense fallback={<div className="flex-1" />}>
          <Search slug={slug} />
        </Suspense>
        <CartButton slug={slug} />
      </div>
      <div className="gold-rule" />
    </header>
  );
}

function Search({ slug }: { slug: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  return (
    <form
      className="ml-auto flex h-[42px] min-w-0 max-w-56 flex-1 items-center gap-2 rounded-full border border-[var(--gold-line)] bg-[#0c0b09] px-3.5 transition focus-within:border-[var(--pk)]"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/${slug}${q.trim() ? `?q=${encodeURIComponent(q.trim())}#servicios` : ""}`);
      }}
    >
      <IconSearch size={16} className="brand shrink-0" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar" className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-[#6b675f]" />
    </form>
  );
}

function CartButton({ slug }: { slug: string }) {
  const { lines } = useCart();
  const n = lines.reduce((a, l) => a + l.q, 0);
  return (
    <Link href={`/${slug}/carrito`} aria-label={`Carrito, ${n} elementos`} className="relative grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full border border-[var(--gold-line)] bg-[#0c0b09] text-[var(--pk)]">
      <IconCart size={19} />
      {n > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10.5px] font-bold text-[#1b1408]" style={{ background: "var(--metal)" }}>{n}</span>
      )}
    </Link>
  );
}

function Menu({ slug, name, cats, contact }: { slug: string; name: string; cats: string[]; contact: Contact }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const maps = contact.maps || (contact.address ? `https://www.google.com/maps/search/${encodeURIComponent(contact.address)}` : "");
  const row = "flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium hover:bg-[var(--s2)]";
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Abrir menú"
        aria-expanded={open}
        className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl border border-[var(--gold-line)] bg-[#0c0b09] text-[var(--pk)]"
      >
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Menú">
          <nav className="reveal flex h-full w-[82%] max-w-xs flex-col gap-1 overflow-y-auto border-r border-[var(--hair)] bg-[var(--s1)] p-5">
            <div className="mb-2 flex items-center justify-between">
              <b className="font-display text-2xl">{name}</b>
              <button onClick={close} aria-label="Cerrar menú" className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--hair)] text-base">
                ✕
              </button>
            </div>
            <Link href={`/${slug}`} onClick={close} className={row}>
              <IconStore size={20} className="brand" /> Inicio
            </Link>
            <Link href={`/${slug}#servicios`} onClick={close} className={row}>
              <IconCal size={20} className="brand" /> Reservar turno
            </Link>
            <Link href={`/${slug}/carrito`} onClick={close} className={row}>
              <IconCart size={20} className="brand" /> Mi carrito
            </Link>
            {cats.length > 0 && (
              <>
                <small className="eyebrow mt-4 px-3">Categorías</small>
                {cats.map((c) => (
                  <Link key={c} href={`/${slug}?cat=${encodeURIComponent(c)}#servicios`} onClick={close} className={row}>
                    <i className="h-px w-3 bg-[var(--pk)]" /> {c}
                  </Link>
                ))}
              </>
            )}
            {(contact.whatsapp || maps || contact.instagram) && <small className="eyebrow mt-4 px-3">Contacto</small>}
            {contact.whatsapp && (
              <a href={`https://wa.me/${contact.whatsapp}`} target="_blank" rel="noopener" className={row}>
                <IconWhatsApp size={20} /> WhatsApp
              </a>
            )}
            {contact.instagram && (
              <a href={`https://instagram.com/${contact.instagram}`} target="_blank" rel="noopener" className={row}>
                <span className="brand w-5 text-center font-bold">@</span> Instagram
              </a>
            )}
            {maps && (
              <a href={maps} target="_blank" rel="noopener" className={row}>
                <IconPin size={20} className="brand" /> Cómo llegar
              </a>
            )}
          </nav>
          <button aria-label="Cerrar menú" onClick={close} className="flex-1 bg-black/60 backdrop-blur-[3px]" />
        </div>
      )}
    </>
  );
}
