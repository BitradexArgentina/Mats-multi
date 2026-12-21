"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";

export type CartLine = {
  k: string; // clave única (id + horario)
  id: string;
  name: string;
  kind: "service" | "product";
  price: number;
  duration: number | null;
  depositPct: number | null;
  image?: string;
  s?: string; // inicio del turno (ISO)
  staff?: string | null; // profesional del servicio
  /** Servicio con varios profesionales: a quién eligió el cliente (o «any» = cualquiera libre). */
  pick?: string;
  staffName?: string;
  q: number;
};

type Cart = {
  tz: string;
  lines: CartLine[];
  ready: boolean;
  add: (l: Omit<CartLine, "k" | "q"> & { q?: number }) => void;
  remove: (k: string) => void;
  clear: () => void;
};

const Ctx = createContext<Cart | null>(null);
const EVENT = "mats-cart";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** Carrito guardado en el navegador, uno por negocio (como en Luciana). */
export function CartProvider({ slug, tz, children }: { slug: string; tz: string; children: React.ReactNode }) {
  const key = `mats_cart_${slug}`;
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(key) ?? "[]", () => null);
  const ready = raw !== null;
  const lines = useMemo<CartLine[]>(() => {
    try {
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }, [raw]);

  const save = useCallback(
    (next: CartLine[]) => {
      localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );

  const value = useMemo<Cart>(
    () => ({
      tz,
      lines,
      ready,
      add: (l) => {
        const k = l.kind === "service" ? `${l.id}|${l.s}` : l.id;
        const existing = lines.find((x) => x.k === k);
        if (existing && l.kind === "service") return;
        if (existing) save(lines.map((x) => (x.k === k ? { ...x, q: Math.min(50, x.q + (l.q ?? 1)) } : x)));
        else save([...lines, { ...l, k, q: l.q ?? 1 }]);
      },
      remove: (k) => save(lines.filter((x) => x.k !== k)),
      clear: () => save([]),
    }),
    [tz, lines, ready, save],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart fuera de CartProvider");
  return c;
}

export function CartBadge({ slug }: { slug: string }) {
  const { lines } = useCart();
  const n = lines.reduce((a, l) => a + l.q, 0);
  return (
    <a href={`/${slug}/carrito`} className="relative rounded-full border border-[var(--line)] px-3 py-1.5 text-sm">
      Carrito
      {n > 0 && (
        <span className="badge-gold ml-2 rounded-full px-2 py-0.5 text-xs font-semibold">
          {n}
        </span>
      )}
    </a>
  );
}
