"use client";

import { useState } from "react";
import { STORE_SECTIONS, sectionPlan, type StoreLayout } from "@/lib/store-layout";

/** Ordenar con flechas y mostrar/ocultar las secciones de la tienda. Se guarda con el formulario de Marca. */
export function SectionsEditor({ initial }: { initial?: StoreLayout | null }) {
  const [rows, setRows] = useState(sectionPlan(initial));
  const label = (k: string) => STORE_SECTIONS.find((s) => s.key === k)?.label ?? k;
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    const r = [...rows];
    [r[i], r[j]] = [r[j], r[i]];
    setRows(r);
  };
  const value: StoreLayout = { order: rows.map((r) => r.key), hide: rows.filter((r) => !r.show).map((r) => r.key) };
  return (
    <div className="space-y-2">
      <p className="muted text-xs">La portada siempre va arriba. Usá las flechas ▲▼ para cambiar el orden y destildá «Mostrar» para esconder una parte.</p>
      <input type="hidden" name="layout" value={JSON.stringify(value)} />
      <ul className="space-y-1.5">
        {rows.map((r, i) => (
          <li key={r.key} className={`card flex items-center gap-2 !rounded-xl px-3 py-2 text-sm ${r.show ? "" : "opacity-55"}`}>
            <span className="flex flex-col">
              <button type="button" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)} className="px-1 leading-none disabled:opacity-25">
                ▲
              </button>
              <button type="button" aria-label="Bajar" disabled={i === rows.length - 1} onClick={() => move(i, 1)} className="px-1 leading-none disabled:opacity-25">
                ▼
              </button>
            </span>
            <span className="min-w-0 flex-1">{label(r.key)}</span>
            {r.key === "servicios" ? (
              <span className="muted text-[11.5px]">Siempre visible</span>
            ) : (
              <label className="flex items-center gap-1.5 text-[12.5px]">
                <input type="checkbox" className="h-5 w-5 accent-[var(--pk)]" checked={r.show} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, show: e.target.checked } : x)))} />
                Mostrar
              </label>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
