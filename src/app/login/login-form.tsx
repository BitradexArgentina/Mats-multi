"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** Ingreso con link mágico por email (Supabase Auth, gratis). */
export function LoginForm() {
  const next = useSearchParams().get("next") ?? "/";
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
    const { error } = await createClient().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${location.origin}/auth/confirm?next=${encodeURIComponent(safeNext)}` },
    });
    setState(error ? "error" : "sent");
  }

  if (state === "sent") return <p>Te mandamos un link a {email}. Abrilo desde este dispositivo.</p>;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="tu@email.com"
        className="rounded border border-current/20 bg-transparent p-2"
      />
      <button disabled={state === "sending"} className="rounded bg-neutral-900 p-2 text-white dark:bg-white dark:text-neutral-900">
        {state === "sending" ? "Enviando…" : "Recibir link de ingreso"}
      </button>
      {state === "error" && <p className="text-sm text-red-500">No pudimos enviar el link. Probá de nuevo.</p>}
    </form>
  );
}
