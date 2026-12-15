"use client";

import { useState, useTransition } from "react";
import { Soc } from "@/components/icons";
import { waLink } from "@/lib/whatsapp";

type Act = (id: number, ok: boolean) => Promise<{ error?: string }>;

/**
 * Aprobar / Rechazar una transferencia sin recargar la página: apenas se aprueba aparece
 * el botón de WhatsApp para avisar que el pago se acreditó (antes salía recién al recargar).
 */
export function TransferActions({ id, status, phone, name, paidMsg, act }: { id: number; status: string; phone: string | null; name: string; paidMsg: string; act: Act }) {
  const [st, setSt] = useState(status === "aprobada" ? "aprobado" : status === "rechazada" ? "rechazado" : status);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const go = (ok: boolean) =>
    start(async () => {
      setErr("");
      const r = await act(id, ok);
      if (r.error) setErr(r.error);
      else setSt(ok ? "aprobado" : "rechazado");
    });
  return (
    <>
      {st === "pendiente" && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={busy} onClick={() => go(true)} className="btn btn-primary !min-h-11 w-full text-sm">
            {busy ? "Guardando…" : "✓ Aprobar"}
          </button>
          <button type="button" disabled={busy} onClick={() => go(false)} className="btn btn-outline !min-h-11 w-full text-sm">
            Rechazar
          </button>
        </div>
      )}
      {st !== "pendiente" && status === "pendiente" && (
        <p className={`text-center text-[13px] font-semibold ${st === "aprobado" ? "text-emerald-300" : "text-[var(--soft)]"}`}>
          {st === "aprobado" ? "✅ Aprobado: el plan ya está activo y el acceso salió por mail." : "❌ Rechazado."}
        </p>
      )}
      {err && <p className="text-center text-xs text-red-300">No se pudo guardar: {err}</p>}
      {phone && st === "aprobado" && (
        <a href={waLink(phone, paidMsg)} target="_blank" rel="noreferrer" className="btn btn-outline !min-h-11 w-full gap-2 !border-emerald-400/50 text-sm !text-emerald-300">
          <Soc k="wa" size={20} /> Avisar por WhatsApp que el pago se acreditó
        </a>
      )}
      {phone && st !== "aprobado" && (
        <a href={waLink(phone, `¡Hola! Te escribo de Multi Mats por la transferencia de ${name}.`)} target="_blank" rel="noreferrer" className="block text-center text-[12.5px] text-[var(--pk)] underline">
          Escribir por WhatsApp
        </a>
      )}
    </>
  );
}
