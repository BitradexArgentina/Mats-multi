"use client";

import { usePathname } from "next/navigation";

/** Ancho del contenido de la tienda. En el celular es siempre el mismo; en computadora (1024 px o más)
 *  la portada de la tienda y el panel usan más ancho. Carrito, pago y páginas de texto quedan angostas. */
export function StoreMain({ slug, children }: { slug: string; children: React.ReactNode }) {
  const path = usePathname() || "";
  const wide =
    path === `/${slug}` ? " lg:max-w-6xl" : path.startsWith(`/${slug}/admin`) || path === `/${slug}/regalo` ? " lg:max-w-5xl" : "";
  return <main className={`mx-auto w-full max-w-3xl flex-1 px-4 pb-1${wide}`}>{children}</main>;
}
