"use client";

import { useState, useTransition } from "react";
import { hideBooking } from "../actions";

export type HiddenRow = { id: string; when: string; service: string; client: string; status: string };

/** Turnos eliminados desde el panel: desplegable dentro de Historial, con «Restaurar». */
export function HiddenList({ slug, rows }: { slug: string; rows: HiddenRow[] }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  if (!rows.length) return null;
  return (
    <details className="card p-3">
      <summary className="cursor-pointer text-[14px] font-semibold">
        🗑 Eliminados <span className="text-[var(--soft)]">({rows.length})</span>
      </summary>
      <p className="muted mt-1 text-[12px]">No se ven en ninguna lista. Restaurar lo vuelve a mostrar (un turno que se canceló al eliminarlo sigue cancelado).</p>
      <ul className="mt-2 space-y-1.5">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-2 rounded-xl border border-[var(--hair)] px-3 py-2">
            <div className="min-w-0 flex-1 text-[13px] leading-tight">
              <b className="block truncate">{r.client || "Sin nombre"}</b>
              <span className="block truncate text-[var(--soft)]">
                {r.when} · {r.service} · {r.status}
              </span>
            </div>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const x = await hideBooking(slug, r.id, false);
                  setErr(x.ok ? "" : (x.error ?? "Error"));
                })
              }
              className="chip !h-8 shrink-0 !px-3 text-[12px]"
            >
              ↩️ Restaurar
            </button>
          </li>
        ))}
      </ul>
      {err && <p className="mt-2 text-sm text-red-300">{err}</p>}
    </details>
  );
}
