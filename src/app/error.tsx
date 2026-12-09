"use client";

import { useEffect, useState } from "react";

/** Si una página falla (por ejemplo un corte momentáneo del servidor), se recarga sola una vez. */
export default function Error({ reset }: { error: Error; reset: () => void }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const k = "mats-retry:" + location.pathname;
    const last = Number(sessionStorage.getItem(k) || 0);
    if (Date.now() - last > 30000) {
      sessionStorage.setItem(k, String(Date.now()));
      const t = setTimeout(() => location.reload(), 600);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setShow(true), 0);
    return () => clearTimeout(t);
  }, []);
  return (
    <main className="flex min-h-[60vh] flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      {show ? (
        <>
          <p className="text-lg font-semibold">No pudimos cargar esta página</p>
          <p className="text-sm opacity-70">Revisá tu conexión y probá de nuevo.</p>
          <button
            onClick={() => { sessionStorage.removeItem("mats-retry:" + location.pathname); reset(); location.reload(); }}
            className="rounded-full bg-[#c9a24a] px-6 py-3 font-semibold text-black"
          >
            Reintentar
          </button>
        </>
      ) : (
        <p className="text-sm opacity-70">Cargando…</p>
      )}
    </main>
  );
}
