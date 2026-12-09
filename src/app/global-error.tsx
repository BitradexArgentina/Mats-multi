"use client";

import { useEffect } from "react";

/** Último recurso: si falla el armado general, recarga una vez sola y si no, ofrece reintentar. */
export default function GlobalError() {
  useEffect(() => {
    const k = "mats-gretry:" + location.pathname;
    if (Date.now() - Number(sessionStorage.getItem(k) || 0) > 30000) {
      sessionStorage.setItem(k, String(Date.now()));
      setTimeout(() => location.reload(), 600);
    }
  }, []);
  return (
    <html lang="es">
      <body style={{ background: "#0b0b0c", color: "#f5f1e8", fontFamily: "system-ui", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, textAlign: "center" }}>
        <div>
          <p style={{ fontSize: 18, fontWeight: 600 }}>Cargando…</p>
          <button onClick={() => location.reload()} style={{ marginTop: 16, background: "#c9a24a", color: "#000", border: 0, borderRadius: 999, padding: "12px 24px", fontWeight: 600 }}>
            Reintentar
          </button>
        </div>
      </body>
    </html>
  );
}
