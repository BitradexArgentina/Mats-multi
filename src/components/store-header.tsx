"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { BrandLogo } from "./brand-logo";
import { useCart } from "./cart";
import type { Contact } from "@/types/db";
import { IconCal, IconCart, IconPin, IconSearch, IconWhatsApp } from "./icons";
import { SideMenu, type MenuSection } from "./side-menu";

export function StoreHeader({ slug, name, logo, tag, cats = [], contact = {}, aca = false, gift = false }: { slug: string; name: string; logo?: string; tag?: string; cats?: string[]; contact?: Contact; aca?: boolean; gift?: boolean }) {
  const path = usePathname();
  // El checkout tiene su propio encabezado (como en Luciana).
  if (path.endsWith("/checkout") || path.includes("/admin")) return null;
  return (
    <header className="sticky top-0 z-20 glass">
      <div className="mx-auto flex h-[64px] max-w-3xl items-center lg:max-w-6xl gap-2 px-3.5">
        <Menu slug={slug} name={name} logo={logo} tag={tag} cats={cats} contact={contact} aca={aca} gift={gift} />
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

const svg = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />
);
const I = {
  home: svg('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>'),
  grid: svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 17.5h7M17.5 14v7"/>'),
  phone: svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/>'),
  gift: svg('<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1.5S9 8 12 8zm0 0c2-4 6-4 6-1.5S15 8 12 8z"/>'),
  cap: svg('<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c2 2 10 2 12 0v-5"/>'),
  doc: svg('<path d="M6 3h8l4 4v14H6z"/><path d="M9 12h6M9 16h6"/>'),
  ig: svg('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/>'),
  fb: svg('<path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V9H7v3.5h2V21h3.5v-8.5H15l.5-3.5h-3V7a1 1 0 0 1 1-1H15z"/>'),
  tt: svg('<path d="M15 3c.4 2.6 2 4.2 5 4.5V11c-2 0-3.6-.6-5-1.6V16a5 5 0 1 1-5-5v3.4a1.7 1.7 0 1 0 1.6 1.7V3z"/>'),
};

function Menu({ slug, name, logo, tag, cats, contact, aca, gift }: { slug: string; name: string; logo?: string; tag?: string; cats: string[]; contact: Contact; aca: boolean; gift: boolean }) {
  const maps = contact.maps || (contact.address ? `https://www.google.com/maps/search/${encodeURIComponent(contact.address)}` : "");
  const at = (u: string) => u.replace(/^@/, "");
  const sections: MenuSection[] = [
    {
      title: "Navegación",
      items: [
        { icon: I.home, label: "Inicio", href: `/${slug}` },
        { icon: <IconCal size={21} />, label: "Reservar turno", href: `/${slug}#servicios` },
        { icon: <IconCart size={21} />, label: "Mi carrito", href: `/${slug}/carrito` },
        ...(gift ? [{ icon: I.gift, label: "Regalar una gift card", href: `/${slug}/regalo` }] : []),
        ...(aca ? [{ icon: I.cap, label: "Academia y cursos", href: `/${slug}/academia` }] : []),
      ],
    },
    { title: "Categorías", plain: true, group: { icon: I.grid, open: true }, items: cats.map((c) => ({ icon: <i className="mnx-dot" />, label: c, href: `/${slug}?cat=${encodeURIComponent(c)}#servicios` })) },
    {
      title: "Contacto",
      group: { icon: I.phone },
      items: [
        ...(contact.whatsapp ? [{ icon: <IconWhatsApp size={21} />, label: "WhatsApp", href: `https://wa.me/${contact.whatsapp}`, external: true }] : []),
        ...(contact.instagram ? [{ icon: I.ig, label: "Instagram", href: /^https?:/.test(contact.instagram) ? contact.instagram : `https://instagram.com/${at(contact.instagram)}`, external: true }] : []),
        ...(contact.facebook ? [{ icon: I.fb, label: "Facebook", href: /^https?:/.test(contact.facebook) ? contact.facebook : `https://facebook.com/${at(contact.facebook)}`, external: true }] : []),
        ...(contact.tiktok ? [{ icon: I.tt, label: "TikTok", href: /^https?:/.test(contact.tiktok) ? contact.tiktok : `https://tiktok.com/@${at(contact.tiktok)}`, external: true }] : []),
        ...(maps ? [{ icon: <IconPin size={21} />, label: "Cómo llegar", href: maps, external: true }] : []),
      ],
    },
    {
      title: "Información",
      group: { icon: I.info },
      items: [
        ...(gift ? [{ icon: I.gift, label: "Consultar saldo de gift card", href: `/${slug}/regalo/saldo` }] : []),
        { icon: I.doc, label: "Términos y condiciones", href: `/${slug}/terminos` },
      ],
    },
  ];
  return <SideMenu logo={logo} name={name} tag={tag} sections={sections} />;
}
