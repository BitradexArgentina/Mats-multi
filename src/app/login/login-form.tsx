"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

/** Ingreso con email y contraseña, o con link mágico por email (Supabase Auth, gratis). */
export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const [mode, setMode] = useState<"password" | "link" | "reset">("password");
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
    if (mode === "reset") {
      // Olvidé mi contraseña: llega un link que abre /restablecer con la sesión iniciada.
      // Mail propio (mats-recuperar): el link abre /restablecer en cualquier navegador.
      const slug = /^\/([a-z0-9-]+)\/admin/.exec(safeNext)?.[1] ?? "";
      const r = await fetch(`${supabaseUrl}/functions/v1/mats-recuperar`, {
        method: "POST",
        headers: { "content-type": "application/json", apikey: supabaseKey },
        body: JSON.stringify({ email: email.trim().toLowerCase(), slug, aca: false }),
      }).catch(() => null);
      return setState(r?.ok ? "sent" : "error");
    }
    const { error } = await auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${location.origin}/auth/confirm?next=${encodeURIComponent(safeNext)}` },
    });
    setState(error ? "error" : "sent");
  }

  if (state === "sent")
    return (
      <p>
        Te mandamos un link a <b>{email}</b>
        {mode === "reset" ? " para crear una contraseña nueva" : ""}. Abrilo desde este dispositivo. Si no lo ves, revisá
        la carpeta de spam.
      </p>
    );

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
        {state === "sending"
          ? "Enviando…"
          : mode === "password"
            ? "Entrar al panel"
            : mode === "reset"
              ? "Enviarme un link para cambiarla"
              : "Recibir link de ingreso"}
      </button>
      {state === "error" && (
        <p className="text-sm text-red-400">
          {mode === "password"
            ? "Email o contraseña incorrectos."
            : "No pudimos enviar el mail. Esperá un minuto y probá de nuevo."}
        </p>
      )}
      {mode === "reset" && (
        <p className="muted text-sm">Escribí el email con el que entrás y te mandamos un link para crear una contraseña nueva.</p>
      )}
      {mode === "password" && (
        <button
          type="button"
          onClick={() => {
            setMode("reset");
            setState("idle");
          }}
          className="brand text-center text-sm underline"
        >
          ¿Olvidaste tu contraseña?
        </button>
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
