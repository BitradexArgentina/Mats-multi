"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IconArrow } from "@/components/icons";

/** Botón fijo del celular: aparece al pasar la portada y se guarda cuando el cierre ya muestra el mismo botón. */
export function StickyCta({ trial }: { trial: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const els = ["portada", "cierre"].map((id) => document.getElementById(id)).filter((e) => e !== null);
    const seen = new Set<Element>(els);
    const io = new IntersectionObserver((list) => {
      for (const e of list) {
        if (e.isIntersecting) seen.add(e.target);
        else seen.delete(e.target);
      }
      setOn(!seen.size);
    });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
  return (
    <div className={`lx-sticky lg:hidden ${on ? "is-on" : ""}`} inert={!on}>
      <Link href="/empezar" prefetch={false} className="btn btn-primary !min-h-[54px] !rounded-2xl text-[16px]">
        Probar gratis {trial} días <IconArrow size={18} />
      </Link>
    </div>
  );
}
