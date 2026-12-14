"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Desde la 5ª visita, la tienda le pregunta el cumpleaños a el cliente (una sola vez, opcional). */
export function BdayAsk({ token, brand }: { token: string; brand: string }) {
  const [show, setShow] = useState(false);
  const [d, setD] = useState("");
  const [m, setM] = useState("");
  const [state, setState] = useState<"" | "busy" | "ok">("");
  useEffect(() => {
    if (localStorage.getItem(`mats-bd-${token}`)) return;
    createClient()
      .rpc("bday_ask", { p_token: token })
      .then(({ data }) => setShow(Boolean(data)));
  }, [token]);
  if (!show) return null;
  const hide = () => {
    localStorage.setItem(`mats-bd-${token}`, "1");
    setShow(false);
  };
  if (state === "ok")
    return <div className="card p-4 text-center text-sm">🎂 ¡Listo! {brand} te va a saludar en tu día.</div>;
  const sel = "min-w-0 flex-1 rounded-xl border border-[var(--line)] bg-[var(--s1)] p-3 text-[15px] text-[var(--ink)]";
  return (
    <div className="card space-y-3 p-4">
      <div>
        <b className="block text-[15px]">🎂 ¡Gracias por volver!</b>
        <p className="text-[13.5px] text-[var(--soft)]">¿Cuándo es tu cumpleaños? {brand} quiere tenerte un mimo ese día. Es opcional.</p>
      </div>
      <div className="flex gap-2">
        <select value={d} onChange={(e) => setD(e.target.value)} className={sel} aria-label="Día">
          <option value="">Día</option>
          {Array.from({ length: 31 }, (_, i) => (
            <option key={i} value={String(i + 1).padStart(2, "0")}>
              {i + 1}
            </option>
          ))}
        </select>
        <select value={m} onChange={(e) => setM(e.target.value)} className={sel} aria-label="Mes">
          <option value="">Mes</option>
          {MONTHS.map((t, i) => (
            <option key={t} value={String(i + 1).padStart(2, "0")}>
              {t}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <button type="button" onClick={hide} className="btn btn-outline !min-h-11 px-4 text-sm">
          Ahora no
        </button>
        <button
          type="button"
          disabled={!d || !m || state === "busy"}
          className="btn btn-primary !min-h-11 text-sm disabled:opacity-50"
          onClick={async () => {
            setState("busy");
            const { data } = await createClient().rpc("bday_set", { p_token: token, p_bd: `${m}-${d}` });
            localStorage.setItem(`mats-bd-${token}`, "1");
            setState(data ? "ok" : "");
            if (!data) setShow(false);
          }}
        >
          Guardar mi cumpleaños
        </button>
      </div>
    </div>
  );
}
