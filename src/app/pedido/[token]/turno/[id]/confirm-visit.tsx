"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * «Confirmo que voy»: el cliente confirma su turno con un toque desde el recordatorio por email.
 * Si viene del botón del mail (?ok=1) se confirma solo al abrir la página.
 * Una sola vez por horario: si ya confirmó (done) se muestra confirmado; si el turno se reprograma, vuelve a pedirlo.
 */
export function ConfirmVisit({ token, id, auto, bizName, done = false }: { token: string; id: string; auto: boolean; bizName: string; done?: boolean }) {
  const [st, setSt] = useState<"idle" | "busy" | "ok" | "err">(done ? "ok" : "idle");
  const once = useRef(false);
  async function go() {
    setSt("busy");
    const { data, error } = await createClient().rpc("bk_client_ok", { p_token: token, p_booking: id });
    setSt(!error && (data as { ok?: boolean } | null)?.ok ? "ok" : "err");
  }
  useEffect(() => {
    if (auto && !done && !once.current) {
      once.current = true;
      // Se confirma después de pintar, para que se vea el cartel mientras tanto.
      const t = setTimeout(go, 0);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);
  if (st === "ok")
    return (
      <div className="card flex items-center gap-3 border-emerald-400/40 p-4 text-sm">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-400/15 text-[20px] text-emerald-300">✓</span>
        <span>
          <b className="block text-[15px]">¡Gracias! Confirmaste tu turno</b>
          <span className="muted">{bizName} ya sabe que venís. Si te surge algo, cambialo acá abajo.</span>
        </span>
      </div>
    );
  return (
    <div className="card space-y-2.5 p-4 text-center text-sm">
      <b className="block text-[16px]">¿Venís a tu turno?</b>
      <p className="muted">Confirmalo con un toque y {bizName} te espera con todo listo.</p>
      <button type="button" onClick={go} disabled={st === "busy"} className="btn btn-primary !min-h-12">
        {st === "busy" ? "Confirmando…" : "✓ Sí, confirmo que voy"}
      </button>
      {st === "err" && <p className="text-xs text-red-300">No se pudo confirmar. Probá de nuevo o escribile a la tienda.</p>}
    </div>
  );
}
