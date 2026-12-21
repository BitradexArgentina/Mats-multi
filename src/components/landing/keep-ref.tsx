"use client";

import { useEffect } from "react";

/** Guarda quién recomendó (/?ref=tienda, viene del sello de las tiendas Gratis) hasta que la persona se anota. */
export function KeepRef() {
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (!ref || !/^[a-z0-9-]{2,40}$/.test(ref)) return;
    try {
      sessionStorage.setItem("mats-ref", ref);
    } catch {}
  }, []);
  return null;
}
