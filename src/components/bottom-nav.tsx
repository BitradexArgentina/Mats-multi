"use client";

import Link from "@/components/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

export type NavIcon =
  | "home"
  | "cal"
  | "list"
  | "cash"
  | "brush"
  | "user"
  | "store"
  | "plus"
  | "eye"
  | "people"
  | "gift"
  | "gear"
  | "more"
  | "share";

const PATHS: Record<NavIcon, string> = {
  home: "M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10",
  cal: "M4 6.5h16v13H4zM4 10.5h16M8.5 4v4M15.5 4v4",
  list: "M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01",
  cash: "M3.5 7h17v10h-17zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6.5 7v10M17.5 7v10",
  brush: "M14.5 4.5l5 5-8 8H6.5v-5zM12 7l5 5",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5",
  store:
    "M4 9.5 5.5 4.5h13L20 9.5M4 9.5h16M4 9.5c0 1.7 1.3 2.5 2.7 2.5S9.3 11.2 9.3 9.5c0 1.7 1.3 2.5 2.7 2.5s2.7-.8 2.7-2.5c0 1.7 1.3 2.5 2.7 2.5S20 11.2 20 9.5M5.5 12v7.5h13V12",
  plus: "M12 5v14M5 12h14",
  gift: "M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-1.5-3-5-3.5-5-1.2C7 7 9.5 7 12 7zM12 7c1.5-3 5-3.5 5-1.2C17 7 14.5 7 12 7z",
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 19.5c.9-3.2 3.4-5 6.5-5s5.6 1.8 6.5 5M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.8c1.7.7 2.9 2.3 3.5 4.7",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  more: "M5 12h.01M12 12h.01M19 12h.01M4 12a1 1 0 1 0 2 0 1 1 0 0 0-2 0M11 12a1 1 0 1 0 2 0 1 1 0 0 0-2 0M18 12a1 1 0 1 0 2 0 1 1 0 0 0-2 0",
  share: "M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
};

const noop = () => () => {};

/**
 * Barra de botones fija abajo (panel del negocio y panel maestro).
 * Va directo al <body> (portal) para que nada de la página le pase por encima ni por detrás,
 * con fondo sólido. Es un carrete: se desliza con el dedo y en PC tiene flechas.
 */
type NavItem = { href: string; label: string; icon: NavIcon; exact?: boolean; also?: string[] };
type NavProps = { items: NavItem[]; color?: string };

export function BottomNav(props: NavProps) {
  return (
    <Suspense fallback={null}>
      <Bar {...props} />
    </Suspense>
  );
}

function Bar({ items, color }: NavProps) {
  const path = usePathname();
  const qs = useSearchParams().toString();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const reel = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const el = reel.current;
    if (!el) return;
    const update = () =>
      setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [mounted]);

  const move = (dir: number) => reel.current?.scrollBy({ left: dir * 220, behavior: "smooth" });
  const arrow =
    "absolute top-1/2 z-[2] hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-[var(--gold-line)] bg-[#0d0b08] text-[var(--pk)] md:grid";

  const bar = (
    <nav
      aria-label="Menú del panel"
      style={color ? ({ "--brand": color } as React.CSSProperties) : undefined}
      className="repaint fixed inset-x-0 bottom-0 z-[100] border-t border-[var(--gold-line)] bg-[#090807] pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_30px_rgba(0,0,0,.65)]"
    >
      <div className="relative mx-auto max-w-3xl">
        {edges.left && (
          <button type="button" aria-label="Anterior" onClick={() => move(-1)} className={`${arrow} left-1`}>
            ‹
          </button>
        )}
        <ul ref={reel} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain px-1">
          {items.map((it) => {
            const base = it.href.split(/[?#]/)[0];
            const on = it.exact
              ? it.href.includes("?")
                ? `${path}?${qs}` === it.href
                : path === base && !qs.match(/(^|&)s=/)
              : path === base || path.startsWith(base + "/") || !!it.also?.some((a) => path === a || path.startsWith(a + "/"));
            return (
              <li key={it.href} className="min-w-[64px] flex-1 shrink-0 snap-start">
                <Link
                  href={it.href}
                  aria-current={on ? "page" : undefined}
                  className={`flex flex-col items-center gap-1 px-1 py-2.5 text-[10.5px] font-medium transition ${on ? "text-[var(--pk)]" : "text-[var(--soft)] hover:text-[var(--ink)]"}`}
                >
                  <span
                    className={`grid h-9 w-9 place-items-center rounded-full border transition ${on ? "border-[var(--pk)] bg-[color-mix(in_srgb,var(--pk)_14%,transparent)]" : "border-transparent"}`}
                  >
                    <svg viewBox="0 0 24 24" className="h-[21px] w-[21px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d={PATHS[it.icon]} />
                    </svg>
                  </span>
                  <span className="max-w-full truncate">{it.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        {edges.right && (
          <button type="button" aria-label="Siguiente" onClick={() => move(1)} className={`${arrow} right-1`}>
            ›
          </button>
        )}
      </div>
    </nav>
  );

  return (
    // El espacio para que la barra no tape el final lo pone cada panel abajo de todo (pb-28).
    mounted ? createPortal(bar, document.body) : null
  );
}
