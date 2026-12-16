import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * Link de las páginas públicas sin precarga: cada precarga es un pedido más al plan gratis de
 * Cloudflare (100.000 por día entre todas las tiendas). Navega igual al tocar.
 */
export default function Link({ prefetch = false, ...props }: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={prefetch} {...props} />;
}
