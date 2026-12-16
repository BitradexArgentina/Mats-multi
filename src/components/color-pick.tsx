"use client";

import { useState } from "react";
import { PALETTES } from "@/lib/themes";

/**
 * Selector de color igual al del panel de diseño (Marca): círculo con el color elegido, la tira de opciones,
 * la lista de paletas al tocar y «Elegir cualquier otro color». Guarda el color en hexadecimal en `name`.
 */
export function ColorPick({ name, value, onChange, defaultValue = "#d4aa55", title = "Tu color", where }: { name: string; value?: string; onChange?: (hex: string) => void; defaultValue?: string; title?: string; where?: string }) {
  const [own, setOwn] = useState((defaultValue || "#d4aa55").toLowerCase());
  const [open, setOpen] = useState(false);
  const cur = (value ?? own).toLowerCase();
  const set = (hex: string) => {
    const h = hex.toLowerCase();
    setOwn(h);
    onChange?.(h);
  };
  const hit = PALETTES.find((p) => p.c.toLowerCase() === cur);
  return (
    <div className="card overflow-hidden">
      <input type="hidden" name={name} value={cur} />
      {where && <p className="border-b border-[var(--hair)] p-3 text-[12.5px] leading-snug text-[var(--soft)]">📍 {where}</p>}
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 p-3 text-left">
        <span className="h-12 w-12 shrink-0 rounded-full border-2 border-[var(--hair2)]" style={{ background: cur }} />
        <span className="min-w-0 flex-1">
          <b className="block text-[15px]">🎨 {title}</b>
          <span className="block truncate text-[12.5px] text-[var(--soft)]">
            Elegido: <b className="text-[var(--ink)]">{hit?.label ?? cur}</b> · tocá para ver las {PALETTES.length} opciones
          </span>
          <span className="mt-1.5 flex gap-1">
            {PALETTES.map((o) => (
              <i key={o.key} className="h-4 w-4 rounded-full border border-black/40" style={{ background: o.c }} />
            ))}
          </span>
        </span>
        <span className="text-[var(--soft)]">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <ul className="grid grid-cols-2 gap-2 border-t border-[var(--hair)] p-3">
          {PALETTES.map((o) => (
            <li key={o.key}>
              <button
                type="button"
                onClick={() => (set(o.c), setOpen(false))}
                className={`flex w-full items-center gap-2 rounded-xl border p-2 text-left text-[12.5px] ${hit?.key === o.key ? "border-[var(--pk)]" : "border-[var(--hair)]"}`}
              >
                <i className="h-6 w-6 shrink-0 rounded-full" style={{ background: o.c }} />
                {o.label}
              </button>
            </li>
          ))}
          <li className="col-span-2">
            <label className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[var(--gold-line)] p-2 text-[12.5px]">
              <input type="color" value={/^#[0-9a-f]{6}$/i.test(cur) ? cur : "#d4aa55"} onChange={(e) => set(e.target.value)} className="h-7 w-9 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0" />
              🎨 Elegir cualquier otro color{hit ? "" : ` · ${cur}`}
            </label>
          </li>
        </ul>
      )}
    </div>
  );
}
