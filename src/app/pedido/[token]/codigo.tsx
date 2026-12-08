"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** Aplicar un cupón o gift card a una reserva que todavía no se pagó. */
export function AplicarCodigo({ token }: { token: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="muted text-sm underline">
        🎟️ ¿Tenés un cupón o gift card?
      </button>
    );
  async function apply() {
    setSending(true);
    setErr(null);
    const { error } = await createClient().rpc("order_apply_code", { p_token: token, p_code: v });
    setSending(false);
    if (error) return setErr(error.message.includes("VENCIDO") ? "Ese código ya no está vigente." : "Código no válido.");
    router.refresh();
  }
  return (
    <div className="card space-y-2 p-3">
      <div className="flex gap-2">
        <label className="field flex-1">
          <input placeholder="Código" maxLength={20} value={v} onChange={(e) => setV(e.target.value.toUpperCase())} />
        </label>
        <button type="button" disabled={!v.trim() || sending} onClick={apply} className="btn btn-primary !w-auto px-4">
          {sending ? "…" : "Aplicar"}
        </button>
      </div>
      {err && <p className="text-sm text-red-400">{err}</p>}
    </div>
  );
}
