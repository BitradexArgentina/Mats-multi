"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavIcon =
  | "home"
  | "cal"
  | "list"
  | "cash"
  | "brush"
  | "user"
  | "store"
  | "plus"
  | "eye";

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
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
};

/** Barra de botones fija abajo (panel del negocio y panel maestro). */
export function BottomNav({
  items,
}: {
  items: { href: string; label: string; icon: NavIcon; exact?: boolean }[];
}) {
  const path = usePathname();
  return (
    <>
      <div aria-hidden className="h-24" />
      <nav className="glass fixed inset-x-0 bottom-0 z-40 border-t border-[var(--gold-line)] pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto flex max-w-3xl justify-around px-1">
          {items.map((it) => {
            const on = it.exact
              ? path === it.href
              : path === it.href || path.startsWith(it.href + "/");
            return (
              <li key={it.href} className="min-w-0 flex-1">
                <Link
                  href={it.href}
                  aria-current={on ? "page" : undefined}
                  className={`flex flex-col items-center gap-1 py-2.5 text-[10.5px] font-medium transition ${on ? "text-[var(--pk)]" : "text-[var(--soft)] hover:text-[var(--ink)]"}`}
                >
                  <span
                    className={`grid h-9 w-9 place-items-center rounded-full border transition ${on ? "border-[var(--pk)] bg-[color-mix(in_srgb,var(--pk)_14%,transparent)]" : "border-transparent"}`}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-[21px] w-[21px]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d={PATHS[it.icon]} />
                    </svg>
                  </span>
                  <span className="max-w-full truncate">{it.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
