"use client";

import { usePathname } from "next/navigation";

/** El pie de la tienda (términos y logo de Mats) no se muestra dentro de los paneles. */
export function FooterGate({ slug, children }: { slug: string; children: React.ReactNode }) {
  const path = usePathname() || "";
  return path.startsWith(`/${slug}/admin`) ? null : <>{children}</>;
}
