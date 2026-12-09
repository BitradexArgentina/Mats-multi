"use client";

import Link from "next/link";
import { useState } from "react";

export type Step = { icon: string; title: string; text: string; href?: string };

/** Botón «Primeros pasos» (como Luciana): guía corta para arrancar con el panel. */
export function FirstSteps({ steps, title = "Primeros pasos" }: { steps: Step[]; title?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="chip !h-10 gap-2">
        🚀 {title}
      </button>
      {open && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[200] flex items-end justify-center bg-black/70 p-3 sm:items-center" onClick={() => setOpen(false)}>
          <div className="card max-h-[85vh] w-full max-w-md space-y-3 overflow-y-auto p-4 text-left" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="title-grad text-[26px] leading-none">{title}</h2>
              <button type="button" aria-label="Cerrar" onClick={() => setOpen(false)} className="h-9 w-9 rounded-full border border-[var(--hair)]">
                ✕
              </button>
            </div>
            <ol className="space-y-2">
              {steps.map((s, i) => {
                const body = (
                  <>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[var(--gold-line)] text-[13px] text-[var(--pk)]">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <b className="block text-[14px]">
                        {s.icon} {s.title}
                      </b>
                      <span className="block text-[12.5px] text-[var(--soft)]">{s.text}</span>
                    </span>
                    {s.href && <span className="text-[var(--pk)]">→</span>}
                  </>
                );
                return (
                  <li key={s.title}>
                    {s.href ? (
                      <Link href={s.href} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl border border-[var(--hair)] p-3">
                        {body}
                      </Link>
                    ) : (
                      <div className="flex items-center gap-3 rounded-xl border border-[var(--hair)] p-3">{body}</div>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}
    </>
  );
}
