"use client";

import { useState } from "react";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

/** Pagar el abono mensual de Multi Mats con Mercado Pago. Al aprobarse, se suman los días solos. */
export function AbonoPay({ slug, label, period = "month", outline = false, icon, className = "", action = "abono" }: { slug: string; label: string; period?: "month" | "year"; outline?: boolean; icon?: React.ReactNode; className?: string; action?: "abono" | "cambio" }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={busy}
        className={`btn ${outline ? "btn-outline" : "btn-primary"} !min-h-11 ${className}`}
        onClick={async () => {
          setBusy(true);
          setErr("");
          try {
            const r = await fetch(`${supabaseUrl}/functions/v1/mats-mp`, {
              method: "POST",
              headers: { "content-type": "application/json", apikey: supabaseKey, authorization: `Bearer ${supabaseKey}` },
              body: JSON.stringify({ action, slug, period, back: location.href.startsWith("https://") ? location.href.split("#")[0] : undefined }),
            });
            const j = await r.json();
            if (j.url) {
              location.href = j.url;
              return;
            }
            setErr("No se pudo abrir Mercado Pago. Escribile a Mats por WhatsApp.");
          } catch {
            setErr("No se pudo conectar. Revisá tu internet y probá de nuevo.");
          }
          setBusy(false);
        }}
      >
        {busy ? "Abriendo…" : (<>{icon}{label}</>)}
      </button>
      {err && <p className="text-xs text-red-300">{err}</p>}
    </div>
  );
}
