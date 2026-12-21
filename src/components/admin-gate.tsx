"use client";

import { usePathname } from "next/navigation";

/**
 * Bloqueo del panel. «pay»: compra sin pago acreditado (todo el panel muestra el aviso).
 * «wizard»: tienda nueva sin terminar el asistente (solo se puede usar el asistente y el pedido de armado).
 * Lo de adentro igual no se muestra: el servidor ya mandó el aviso armado en `gate`.
 */
export function AdminGate({ slug, mode, gate, children }: { slug: string; mode: "pay" | "wizard" | null; gate: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname() || "";
  if (!mode) return <>{children}</>;
  if (mode === "wizard" && (path.startsWith(`/${slug}/admin/empezar`) || path.startsWith(`/${slug}/admin/armado`) || path.startsWith(`/${slug}/admin/academia-rapida`) || path.startsWith(`/${slug}/admin/academia-programa`) || path.startsWith(`/${slug}/admin/carga-rapida`))) return <>{children}</>;
  return <>{gate}</>;
}
