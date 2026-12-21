"use client";

import { useMemo, useState } from "react";

const MES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DIA = ["L", "M", "M", "J", "V", "S", "D"];
const pad = (n: number) => String(n).padStart(2, "0");
const key = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const toDate = (k: string) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)));
const fromDate = (d: Date) => key(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
const nice = (k: string) => {
  const d = toDate(k);
  return `${d.getUTCDate()} ${MES[d.getUTCMonth()].slice(0, 3).toLowerCase()} ${d.getUTCFullYear()}`;
};

/** Agrupa fechas sueltas en tramos seguidos: [[desde, hasta], ...]. */
function ranges(list: string[]) {
  const out: [string, string][] = [];
  for (const k of [...list].sort()) {
    const last = out[out.length - 1];
    if (last && toDate(k).getTime() - toDate(last[1]).getTime() === 864e5) last[1] = k;
    else out.push([k, k]);
  }
  return out;
}

function span(a: string, b: string) {
  const [s, e] = a <= b ? [a, b] : [b, a];
  const r: string[] = [];
  for (let t = toDate(s).getTime(); t <= toDate(e).getTime() && r.length < 800; t += 864e5) r.push(fromDate(new Date(t)));
  return r;
}

/**
 * Calendario de días cerrados: tocás días sueltos o marcás un rango (desde → hasta),
 * en cualquier mes y año. Se guarda como la lista de siempre (campo «off»).
 */
export function OffCalendar({ name, initial, today, label = "Días cerrados (feriados, vacaciones)" }: { name: string; initial: string[]; today: string; label?: string }) {
  const [sel, setSel] = useState<string[]>(() => [...new Set(initial)].sort());
  const [view, setView] = useState(() => ({ y: +today.slice(0, 4), m: +today.slice(5, 7) - 1 }));
  const [mode, setMode] = useState<"dia" | "rango">("dia");
  const [from, setFrom] = useState<string | null>(null);
  const set = useMemo(() => new Set(sel), [sel]);
  const tramos = useMemo(() => ranges(sel), [sel]);

  const first = new Date(Date.UTC(view.y, view.m, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const move = (n: number) => setView((v) => ({ y: v.y + Math.floor((v.m + n) / 12), m: (((v.m + n) % 12) + 12) % 12 }));

  function tap(k: string) {
    if (mode === "dia") {
      setSel((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k].sort()));
      return;
    }
    if (!from) {
      setFrom(k);
      return;
    }
    const add = span(from, k);
    setSel((s) => [...new Set([...s, ...add])].sort());
    setFrom(null);
  }

  return (
    <div className="space-y-2 text-sm">
      <span className="muted block">{label}</span>
      <input type="hidden" name={name} value={sel.join(",")} />
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--s1)] p-3">
        <div className="mb-2 flex gap-1.5">
          {(["dia", "rango"] as const).map((x) => (
            <button
              key={x}
              type="button"
              onClick={() => {
                setMode(x);
                setFrom(null);
              }}
              className={`chip flex-1 justify-center ${mode === x ? "on" : ""}`}
            >
              {x === "dia" ? "Días sueltos" : "Rango (desde → hasta)"}
            </button>
          ))}
        </div>
        <p className="muted mb-2 text-xs">
          {mode === "dia" ? "Tocá un día para cerrarlo. Tocalo de nuevo para abrirlo." : from ? `Desde el ${nice(from)}. Ahora tocá el último día.` : "Tocá el primer día y después el último. Puede ser de otro mes o año."}
        </p>
        <div className="mb-2 flex items-center justify-between">
          <button type="button" onClick={() => move(-1)} className="chip !px-3" aria-label="Mes anterior">
            ‹
          </button>
          <b className="text-[15px]">
            {MES[view.m]} {view.y}
          </b>
          <button type="button" onClick={() => move(1)} className="chip !px-3" aria-label="Mes siguiente">
            ›
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {DIA.map((d, i) => (
            <span key={i} className="muted text-[11px]">
              {d}
            </span>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <span key={"e" + i} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const k = key(view.y, view.m, i + 1);
            const on = set.has(k);
            const start = from === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => tap(k)}
                className={`h-9 rounded-lg text-[13px] tabular-nums transition ${
                  on || start ? "bg-[var(--pk)] font-semibold text-[#0b0b0c]" : k < today ? "text-[var(--soft)] opacity-50" : "hover:bg-[var(--s2)]"
                } ${k === today && !on ? "ring-1 ring-[var(--pk)]" : ""}`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>
      {tramos.length > 0 ? (
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-1.5">
            {tramos.map(([a, b]) => (
              <span key={a} className="chip !gap-1.5 !pr-1.5">
                {a === b ? nice(a) : `${nice(a)} → ${nice(b)}`}
                <button
                  type="button"
                  aria-label="Quitar"
                  onClick={() => {
                    const out = new Set(span(a, b));
                    setSel((s) => s.filter((x) => !out.has(x)));
                  }}
                  className="grid h-5 w-5 place-items-center rounded-full bg-[var(--s2)] text-[11px]"
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
          <button type="button" onClick={() => setSel([])} className="muted text-xs underline">
            Quitar todos
          </button>
        </div>
      ) : (
        <p className="muted text-xs">No hay días cerrados.</p>
      )}
      <p className="muted text-xs">Esos días no se pueden reservar turnos. Tocá «Guardar» para aplicar.</p>
    </div>
  );
}
