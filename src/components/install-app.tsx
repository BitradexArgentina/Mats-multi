"use client";

import { useEffect, useState } from "react";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Botón para instalar el panel como app (Android/PC) o explicar cómo en iPhone. */
export function InstallApp({ className = "" }: { className?: string }) {
  const [evt, setEvt] = useState<BIP | null>(null);
  const [mode, setMode] = useState<"hidden" | "prompt" | "ios" | "manual">("hidden");
  const [help, setHelp] = useState(false);

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    if (standalone) return;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    // Ya instalada en este equipo: el botón se esconde. Si la desinstala, el navegador vuelve a
    // ofrecer la instalación (beforeinstallprompt) y el botón reaparece solo.
    const KEY = "mm-inst";
    const installed = () => {
      try {
        return localStorage.getItem(KEY) === "1";
      } catch {
        return false;
      }
    };
    const t = setTimeout(() => setMode(installed() ? "hidden" : ios ? "ios" : "manual"), 0);
    const on = (e: Event) => {
      e.preventDefault();
      try {
        localStorage.removeItem(KEY);
      } catch {}
      setEvt(e as BIP);
      setMode("prompt");
    };
    const done = () => {
      try {
        localStorage.setItem(KEY, "1");
      } catch {}
      setEvt(null);
      setMode("hidden");
    };
    window.addEventListener("beforeinstallprompt", on);
    window.addEventListener("appinstalled", done);
    return () => {
      clearTimeout(t);
      window.removeEventListener("beforeinstallprompt", on);
      window.removeEventListener("appinstalled", done);
    };
  }, []);

  if (mode === "hidden") return null;
  return (
    <span className={`inline-flex flex-col items-center ${className}`}>
      <button
        type="button"
        className="chip !h-10 gap-2"
        onClick={async () => {
          if (evt) {
            await evt.prompt();
            const r = await evt.userChoice;
            setEvt(null);
            if (r?.outcome === "accepted") {
              try {
                localStorage.setItem("mm-inst", "1");
              } catch {}
            }
            setMode("hidden");
          } else setHelp((h) => !h);
        }}
      >
        📲 Instalar app del panel
      </button>
      {help && (
        <small className="mt-2 max-w-[280px] text-center text-[12px] text-[var(--soft)]">
          {mode === "ios"
            ? "En Safari tocá Compartir ⬆️ y después «Agregar a inicio»."
            : "En Chrome tocá los tres puntos ⋮ y después «Instalar app» o «Agregar a la pantalla principal»."}
        </small>
      )}
    </span>
  );
}
