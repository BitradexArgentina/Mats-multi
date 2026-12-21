"use client";

import { useState } from "react";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

const MSG: Record<string, string> = {
  YA_PAGADO: "Esta reserva ya está pagada. Actualizá la página.",
  VENCIDO: "El tiempo para pagar venció. Escribinos por WhatsApp o reservá de nuevo.",
  MP_NO_CONFIGURADO: "El pago automático no está disponible ahora. Escribinos por WhatsApp.",
};

/** Botón de pago con Mercado Pago automático: crea el cobro y abre Mercado Pago. Al aprobarse, el turno se confirma solo. */
export function MpPay({ token, label }: { token: string; label: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr("");
          try {
            const r = await fetch(`${supabaseUrl}/functions/v1/mats-mp`, {
              method: "POST",
              headers: { "content-type": "application/json", apikey: supabaseKey, authorization: `Bearer ${supabaseKey}` },
              body: JSON.stringify({ action: "pay", token, back: location.href.startsWith("https://") ? location.href.split("#")[0] : undefined }),
            });
            const j = await r.json();
            if (j.url) {
              location.href = j.url;
              return;
            }
            setErr(MSG[j.error] ?? "No se pudo abrir Mercado Pago. Probá de nuevo en un momento.");
          } catch {
            setErr("No se pudo conectar. Revisá tu internet y probá de nuevo.");
          }
          setBusy(false);
        }}
        className="btn btn-primary"
      >
        {busy ? "Abriendo Mercado Pago…" : label}
      </button>
      {err && <p className="text-center text-sm text-red-300">{err}</p>}
      <p className="muted text-center text-[12px]">Al aprobarse el pago, tu turno se confirma solo ✅</p>
    </div>
  );
}
