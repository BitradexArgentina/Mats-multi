"use client";

import { useEffect, useState } from "react";
import { formatPrice } from "@/lib/format";
import { IconAward, IconCheck, IconSpark, IconStore } from "./icons";

export type Sale = { k: string; kind?: "buy" | "trial" | "founder"; n: string | null; tier: string; amount: number; at: string; left?: number };
type Shown = Sale & { ago: string; label: string };

const ICON: Record<string, (p: { size?: number }) => React.ReactNode> = { solo: IconStore, inicial: IconStore, pro: IconStore, academia: IconAward, total: IconSpark };

function ago(at: string, now: number) {
  const m = Math.max(1, Math.round((now - Date.parse(at)) / 60000));
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} ${h === 1 ? "hora" : "horas"}`;
  const d = Math.round(h / 24);
  return `hace ${d} ${d === 1 ? "día" : "días"}`;
}

/**
 * Avisos de compras recientes en la página de ventas.
 * Solo compras REALES de planes (las trae recent_sales()): si no hay, no se muestra nada.
 * Uno a la vez, abajo al centro: el primero a los 3 s, después cada 8 a 15 s, 4 s en pantalla.
 * Cada compra sale una sola vez por visita y nunca dos seguidas del mismo comprador.
 */
export function RecentSales({ sales, labels, founder }: { sales: Sale[]; labels: Record<string, string>; founder?: { pct: number; left: number } | null }) {
  const [cur, setCur] = useState<Shown | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!sales.length && !founder) return;
    // Orden: alternar compradores para no repetir el mismo seguido.
    const queue: Sale[] = [];
    const rest = [...sales];
    while (rest.length) {
      const last = queue[queue.length - 1];
      const i = rest.findIndex((s) => !last || s.k !== last.k);
      queue.push(rest.splice(i < 0 ? 0 : i, 1)[0]);
    }
    // Precio fundador (dato real del panel): va segundo, o primero si no hay actividad.
    if (founder) queue.splice(Math.min(1, queue.length), 0, { k: "founder", kind: "founder", n: null, tier: "founder", amount: founder.pct, at: "", left: founder.left });
    const timers: ReturnType<typeof setTimeout>[] = [];
    let idx = 0;
    const show = () => {
      const s = queue[idx++];
      if (!s) return;
      setCur({ ...s, ago: s.at ? ago(s.at, Date.now()) : "", label: labels[s.tier] ?? "Multi Mats" });
      setOpen(true);
      timers.push(setTimeout(() => setOpen(false), 4000));
      if (idx < queue.length) timers.push(setTimeout(show, 4000 + 8000 + Math.random() * 7000));
    };
    timers.push(setTimeout(show, 3000));
    return () => timers.forEach(clearTimeout);
  }, [sales, labels, founder]);

  if (!cur) return null;
  const Icon = cur.kind === "founder" ? IconAward : cur.kind === "trial" ? IconSpark : (ICON[cur.tier] ?? IconStore);
  return (
    <div
      role="status"
      aria-live="polite"
      className={`rs-toast pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 ${open ? "rs-on" : ""}`}
    >
      <div className="flex w-full max-w-[340px] items-center gap-3 rounded-2xl border border-[var(--gold-line)] bg-[rgba(14,12,9,.96)] p-2.5 pr-3.5 shadow-[0_18px_40px_-12px_rgba(0,0,0,.9)] backdrop-blur">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[linear-gradient(135deg,#f3dc9a,#d4aa55_55%,#a37a2c)] text-[#1a140a]">
          <Icon size={20} />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          {cur.kind === "founder" ? (
            <>
              <span className="block text-[13px]">
                Quedan <b className="text-[var(--pk)]">{cur.left} {cur.left === 1 ? "lugar" : "lugares"}</b> con precio fundador
              </span>
              <span className="mt-0.5 block text-[12px] text-[var(--soft)]">{cur.amount}% de descuento en cualquier plan, para siempre</span>
            </>
          ) : cur.kind === "trial" ? (
            <>
              <span className="block truncate text-[13px]">
                <b>{cur.n ?? "Un negocio"}</b> empezó su prueba gratis
              </span>
              <span className="mt-0.5 block text-[12px] text-[var(--soft)]">{cur.ago}</span>
            </>
          ) : (
            <>
              <span className="block truncate text-[13px]">
                <b>{cur.n ?? "Un negocio"}</b> contrató <b className="text-[var(--pk)]">{cur.label}</b>
              </span>
              <span className="mt-0.5 block text-[12px] text-[var(--soft)]">
                {formatPrice(Number(cur.amount), "ARS")} · {cur.ago}
              </span>
            </>
          )}
        </span>
        {cur.kind !== "founder" && (
          <span className="flex shrink-0 items-center gap-1 text-[10px] uppercase tracking-[.12em] text-emerald-300/90">
            <IconCheck size={12} /> Real
          </span>
        )}
      </div>
    </div>
  );
}
