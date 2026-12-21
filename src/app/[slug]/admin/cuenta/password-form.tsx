"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function PasswordForm() {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [state, setState] = useState<
    "idle" | "saving" | "ok" | "error" | "mismatch" | "short"
  >("idle");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (a.length < 8) return setState("short");
    if (a !== b) return setState("mismatch");
    setState("saving");
    const { error } = await createClient().auth.updateUser({ password: a });
    if (error) return setState("error");
    setA("");
    setB("");
    setState("ok");
  }

  const field =
    "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] px-3 py-3 outline-none focus:border-[var(--pk)]";
  return (
    <form onSubmit={onSubmit} className="card space-y-3 p-4">
      <input
        type="password"
        autoComplete="new-password"
        value={a}
        onChange={(e) => setA(e.target.value)}
        placeholder="Nueva contraseña (mínimo 8)"
        className={field}
        required
      />
      <input
        type="password"
        autoComplete="new-password"
        value={b}
        onChange={(e) => setB(e.target.value)}
        placeholder="Repetí la nueva contraseña"
        className={field}
        required
      />
      <button disabled={state === "saving"} className="btn btn-primary">
        {state === "saving" ? "Guardando…" : "Cambiar contraseña"}
      </button>
      {state === "ok" && (
        <p className="brand text-sm">Listo, tu contraseña quedó cambiada.</p>
      )}
      {state === "short" && (
        <p className="text-sm text-red-400">Usá al menos 8 caracteres.</p>
      )}
      {state === "mismatch" && (
        <p className="text-sm text-red-400">
          Las dos contraseñas no coinciden.
        </p>
      )}
      {state === "error" && (
        <p className="text-sm text-red-400">
          No se pudo cambiar. Probá con otra contraseña.
        </p>
      )}
    </form>
  );
}
