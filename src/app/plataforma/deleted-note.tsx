"use client";
import { useEffect, useState } from "react";

/** Aviso de tienda eliminada: se muestra una vez, limpia la dirección para que no quede fijo. */
export function DeletedNote({ slug }: { slug: string }) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    // Sin «?deleted=» en la dirección: al recargar o volver no queda el aviso fijo.
    window.history.replaceState(null, "", "/plataforma");
    const t = setTimeout(() => setOn(false), 6000);
    return () => clearTimeout(t);
  }, []);
  if (!on) return null;
  return (
    <p className="card flex items-center justify-between gap-3 p-3 text-sm">
      <span>🗑️ /{slug} eliminada con todo lo suyo. Ya no aparece en la lista.</span>
      <button type="button" onClick={() => setOn(false)} className="chip !h-8 !px-3" aria-label="Cerrar aviso">
        ✕
      </button>
    </p>
  );
}
