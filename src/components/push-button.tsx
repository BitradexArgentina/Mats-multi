"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const b64u = (s: string) => {
  const p = "=".repeat((4 - (s.length % 4)) % 4);
  const r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...r].map((c) => c.charCodeAt(0)));
};
const timeout = <T,>(p: Promise<T>, ms: number, m: string) =>
  Promise.race([p, new Promise<T>((_, j) => setTimeout(() => j(new Error(m)), ms))]);

/** Guarda la suscripción con la dirección actual; si la base todavía no tiene la función nueva, usa la vieja. */
async function saveSub(j: PushSubscriptionJSON) {
  const sb = createClient();
  const args = { p_endpoint: j.endpoint!, p_p256dh: j.keys!.p256dh, p_auth: j.keys!.auth };
  const r = await sb.rpc("save_push_sub2", { ...args, p_origin: location.origin });
  return r.error ? sb.rpc("save_push_sub", args) : r;
}

type State = "loading" | "unsupported" | "off" | "on" | "blocked" | "busy";

/** Activar / probar avisos push en este celular (como "Probar aviso" de Luciana). */
export function PushButton({ className = "" }: { className?: string }) {
  const [state, setState] = useState<State>("loading");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const t = setTimeout(async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("unsupported");
      if (Notification.permission === "denied") return setState("blocked");
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      setState(sub && Notification.permission === "granted" ? "on" : "off");
      // Marca de qué dirección es este aviso (así no llegan repetidos desde direcciones viejas).
      if (sub && Notification.permission === "granted") saveSub(sub.toJSON()).catch(() => {});
    }, 0);
    return () => clearTimeout(t);
  }, []);

  async function enable() {
    setState("busy");
    setMsg("Pidiendo permiso…");
    try {
      if (Notification.permission === "default") await Notification.requestPermission();
      if (Notification.permission !== "granted") {
        setState("blocked");
        return setMsg("Los avisos están bloqueados. Activalos en los permisos del sitio del navegador.");
      }
      setMsg("Conectando este celular…");
      const reg = await timeout(navigator.serviceWorker.register("/sw.js"), 15000, "no cargó el servicio de avisos");
      await timeout(navigator.serviceWorker.ready, 15000, "el servicio de avisos no se activó");
      const sb = createClient();
      const { data: key } = await sb.rpc("push_public_key");
      if (!key) throw new Error("faltan las claves de avisos");
      let sub = await reg.pushManager.getSubscription();
      if (!sub)
        sub = await timeout(
          reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(String(key)) }),
          25000,
          "el celular no respondió (revisá la conexión)",
        );
      const j = sub.toJSON();
      const { error } = await saveSub(j);
      if (error) throw error;
      setState("on");
      setMsg("Listo, avisos activados en este celular. Tocá «Probar aviso».");
    } catch (e) {
      setState("off");
      setMsg(`No se pudo activar: ${String((e as Error)?.message ?? e).slice(0, 140)}`);
    }
  }

  async function test() {
    setState("busy");
    const { data, error } = await createClient().rpc("test_push");
    setState("on");
    setMsg(
      error
        ? "No se pudo mandar la prueba."
        : data
          ? "Te mandamos un aviso de prueba. Llega en unos segundos 🔔"
          : "Este celular todavía no quedó registrado. Tocá «Activar avisos».",
    );
  }

  if (state === "loading") return null;
  const base = `chip !h-10 gap-2 ${className}`;
  return (
    <div className="flex flex-col items-center gap-1.5">
      {state === "unsupported" ? (
        <span className="muted text-xs">Para recibir avisos abrí el panel desde Chrome o instalalo en la pantalla de inicio.</span>
      ) : state === "on" || (state === "busy" && Notification.permission === "granted") ? (
        <button type="button" disabled={state === "busy"} onClick={test} className={base}>
          🔔 Probar aviso
        </button>
      ) : (
        <button type="button" disabled={state === "busy"} onClick={enable} className={`${base} !border-[var(--pk)] text-[var(--pk)]`}>
          🔔 Activar avisos
        </button>
      )}
      {msg && <span className="muted max-w-xs text-center text-xs">{msg}</span>}
    </div>
  );
}
