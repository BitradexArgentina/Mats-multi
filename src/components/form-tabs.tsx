"use client";

import { Children, useState, type ReactNode } from "react";

/**
 * Pestañas dentro de un mismo formulario: las otras pestañas solo se ocultan,
 * así «Guardar» guarda todo junto y no se pierde nada.
 * Ojo: cada pestaña tiene que ser UN elemento (un <div>), no un fragmento <>…</>:
 * desde el servidor los fragmentos llegan como listas y se desarman en varias pestañas.
 */
export function FormTabs({ labels, children, initial = 0 }: { labels: string[]; children: ReactNode; initial?: number }) {
  const [on, setOn] = useState(initial);
  const panels = Children.toArray(children);
  return (
    <div className="space-y-4">
      <div role="tablist" className="sticky top-2 z-[5] grid gap-1.5 rounded-2xl border border-[var(--gold-line)] bg-[#0b0a08]/95 p-1.5 backdrop-blur" style={{ gridTemplateColumns: `repeat(${labels.length}, 1fr)` }}>
        {labels.map((l, i) => (
          <button
            key={l}
            type="button"
            role="tab"
            aria-selected={on === i}
            onClick={() => setOn(i)}
            className={`min-h-10 rounded-xl px-2 text-[13px] font-semibold transition ${on === i ? "[background:var(--metal)] text-[#17130b]" : "text-[var(--soft)]"}`}
          >
            {l}
          </button>
        ))}
      </div>
      {panels.map((p, i) => (
        <div key={i} role="tabpanel" hidden={on !== i} className="space-y-4">
          {p}
        </div>
      ))}
    </div>
  );
}
