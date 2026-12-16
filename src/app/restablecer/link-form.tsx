"use client";

import { useState } from "react";
import { createClient as createJsClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

/** Clave nueva desde el link del mail (mats-recuperar). Funciona en cualquier navegador:
 *  el token se usa recién al tocar Guardar, así los antivirus de correo no lo gastan. */
export function LinkForm({ th, back, backLabel, aca = false }: { th: string; back: string; backLabel: string; aca?: boolean }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "ok" | "short" | "mismatch" | "expired" | "error">("idle");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (a.length < 8) return setState("short");
    if (a !== b) return setState("mismatch");
    setState("saving");
    // Academia: el usuario es solo de esa academia, así que no se guarda sesión (no pisa la del panel).
    const auth = aca ? createJsClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }).auth : createClient().auth;
    const v = await auth.verifyOtp({ type: "recovery", token_hash: th });
    if (v.error) return setState("expired");
    const u = await auth.updateUser({ password: a, data: { must_change: false } });
    if (u.error) return setState("error");
    setState("ok");
  }

  if (state === "ok")
    return (
      <div className="card space-y-3 p-4">
        <p className="brand font-semibold">Listo, tu clave nueva quedó guardada.</p>
        <p className="text-sm text-[var(--soft)]">Ya podés entrar con tu correo y la clave que acabás de crear.</p>
        <a href={back} className="btn btn-primary w-full">{backLabel}</a>
      </div>
    );

  const field = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] px-3 py-3 outline-none focus:border-[var(--pk)]";
  return (
    <form onSubmit={onSubmit} className="card space-y-3 p-4">
      <input type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} placeholder="Clave nueva (mínimo 8)" className={field} required />
      <input type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} placeholder="Repetí la clave nueva" className={field} required />
      <button disabled={state === "saving"} className="btn btn-primary w-full">{state === "saving" ? "Guardando…" : "Guardar mi clave nueva"}</button>
      {state === "short" && <p className="text-sm text-red-400">Usá al menos 8 caracteres.</p>}
      {state === "mismatch" && <p className="text-sm text-red-400">Las dos claves no coinciden.</p>}
      {state === "error" && <p className="text-sm text-red-400">No se pudo guardar. Probá con otra clave.</p>}
      {state === "expired" && (
        <p className="text-sm text-red-400">
          Este link ya se usó o venció (dura 1 hora). Pedí uno nuevo desde «¿Olvidaste tu clave?».{" "}
          <a href={back} className="underline">Volver</a>
        </p>
      )}
    </form>
  );
}
