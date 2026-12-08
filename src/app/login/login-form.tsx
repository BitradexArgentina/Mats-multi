"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** Ingreso con email y contraseña, o con link mágico por email (Supabase Auth, gratis). */
export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const [mode, setMode] = useState<"password" | "link">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const auth = createClient().auth;
    if (mode === "password") {
      const { error } = await auth.signInWithPassword({ email, password });
      if (error) return setState("error");
      router.replace(safeNext);
      router.refresh();
      return;
    }
    const { error } = await auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${location.origin}/auth/confirm?next=${encodeURIComponent(safeNext)}` },
    });
    setState(error ? "error" : "sent");
  }

  if (state === "sent") return <p>Te mandamos un link a {email}. Abrilo desde este dispositivo.</p>;

  const field = "rounded-xl border border-[var(--line)] bg-[var(--s1)] px-3 py-3 outline-none focus:border-[var(--pk)]";
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@email.com" className={field} />
      {mode === "password" && (
        <input
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Contraseña"
          className={field}
        />
      )}
      <button disabled={state === "sending"} className="btn btn-primary">
        {state === "sending" ? "Entrando…" : mode === "password" ? "Entrar al panel" : "Recibir link de ingreso"}
      </button>
      {state === "error" && (
        <p className="text-sm text-red-400">
          {mode === "password" ? "Email o contraseña incorrectos." : "No pudimos enviar el link. Probá de nuevo."}
        </p>
      )}
      <button
        type="button"
        onClick={() => {
          setMode(mode === "password" ? "link" : "password");
          setState("idle");
        }}
        className="muted text-center text-sm underline"
      >
        {mode === "password" ? "Prefiero recibir un link por email" : "Entrar con contraseña"}
      </button>
    </form>
  );
}
