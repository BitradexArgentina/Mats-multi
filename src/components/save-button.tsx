"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

/** Botón Guardar con aviso claro: «Guardando…» y después un cartel verde «Guardado ✓» con link para ver cómo quedó. */
export function Save({ children = "Guardar cambios" }: { children?: React.ReactNode }) {
  const { pending } = useFormStatus();
  const path = usePathname() ?? "";
  const was = useRef(false);
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (was.current && !pending) {
      const t0 = setTimeout(() => !new URLSearchParams(location.search).has("oops") && setDone(Date.now()), 350);
      const t = setTimeout(() => setDone(0), 4500);
      was.current = pending;
      return () => {
        clearTimeout(t0);
        clearTimeout(t);
      };
    }
    was.current = pending;
  }, [pending]);
  const slug = path.split("/")[1];
  const shop = /\/admin\/(marca|vidriera|catalogo|promos)/.test(path) && slug && slug !== "plataforma";
  return (
    <>
      <button disabled={pending} aria-busy={pending} className="btn btn-primary !w-auto px-6 disabled:opacity-70">
        {pending ? "Guardando…" : children}
      </button>
      {done > 0 && (
        <div role="status" className="fixed inset-x-4 top-4 z-[90] mx-auto flex max-w-sm items-center gap-3 rounded-2xl border border-emerald-400/50 bg-[#0d1a12] px-4 py-3 text-[14px] text-emerald-100 shadow-xl">
          <span className="text-lg">✓</span>
          <b className="flex-1">Guardado. Ya está aplicado.</b>
          {shop && (
            <a href={`/${slug}`} target="_blank" rel="noopener" className="rounded-full border border-emerald-300/50 px-3 py-1 text-[12.5px] font-semibold">
              Ver cómo quedó
            </a>
          )}
        </div>
      )}
    </>
  );
}
