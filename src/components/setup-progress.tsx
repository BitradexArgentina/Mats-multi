"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

export type SetupStep = { key: string; icon: React.ReactNode; title: string; text: string; href: string; done: boolean };

const noop = () => () => {};
export const sharedKey = (slug: string) => `mats-shared-${slug}`;

/** Arranque guiado: barra de progreso con lo que le falta a la tienda para estar lista. */
export function SetupProgress({ slug, steps }: { slug: string; steps: SetupStep[] }) {
  // «Compartí tu tienda» se marca solo cuando copian el link o el QR (queda guardado en el celular).
  const shared = useSyncExternalStore(noop, () => localStorage.getItem(sharedKey(slug)) === "1", () => false);
  const list = steps.map((s) => (s.key === "share" ? { ...s, done: s.done || shared } : s));
  const done = list.filter((s) => s.done).length;
  const pct = Math.round((done / list.length) * 100);
  if (pct === 100) return null;
  const next = list.find((s) => !s.done);
  return (
    <div className="card space-y-3 p-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Tu tienda está</p>
          <b className="font-head text-[28px] leading-none">
            <span className="brand">{pct}%</span> lista
          </b>
        </div>
        <span className="text-[12.5px] text-[var(--soft)]">
          {done} de {list.length} pasos
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-[var(--s2,#1a1815)]">
        <div className="h-full rounded-full [background:var(--metal)] transition-all" style={{ width: `${Math.max(4, pct)}%` }} />
      </div>
      {next && (
        <Link href={next.href} className="flex items-center gap-3 rounded-xl border border-[var(--pk)] bg-[color-mix(in_srgb,var(--pk)_10%,transparent)] p-3">
          <span className="text-[22px]">{next.icon}</span>
          <span className="min-w-0 flex-1">
            <b className="block text-[14px]">Siguiente: {next.title}</b>
            <span className="block text-[12.5px] text-[var(--soft)]">{next.text}</span>
          </span>
          <span className="text-[var(--pk)]">→</span>
        </Link>
      )}
      <ol className="grid gap-1.5">
        {list.map((s) => (
          <li key={s.key}>
            <Link href={s.href} className="flex items-center gap-2.5 rounded-lg px-1 py-1 text-[13.5px]">
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[12px] ${
                  s.done ? "border-transparent bg-emerald-500/90 text-white" : "border-[var(--gold-line)] text-[var(--soft)]"
                }`}
              >
                {s.done ? "✓" : ""}
              </span>
              <span className={s.done ? "text-[var(--soft)] line-through decoration-[var(--hair2)]" : ""}>
                {s.icon} {s.title}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
