/* eslint-disable @next/next/no-img-element */
import Link from "@/components/link";

/**
 * Marca de Mats (logo extraído del banner, con fondo transparente y bordes fundidos).
 * full = con la bajada "Estrategia. Creación. Evolución."; si no, solo el trazo "Mats".
 */
export function MatsBrand({ full = false, className = "", link = false }: { full?: boolean; className?: string; link?: boolean }) {
  const img = full ? (
    <img src="/brand/mats-logo.png" srcSet="/brand/mats-logo-sm.png 640w, /brand/mats-logo.png 1285w" sizes="(max-width: 640px) 92vw, 640px" alt="Mats. Estrategia. Creación. Evolución." className={`block h-auto ${className}`} />
  ) : (
    <img src="/brand/mats-mark.png" srcSet="/brand/mats-mark-sm.png 260w, /brand/mats-mark.png 720w" sizes="200px" alt="Mats" className={`inline-block h-auto ${className}`} />
  );
  return link ? (
    <Link href="/" aria-label="Mats" className="inline-flex">
      {img}
    </Link>
  ) : (
    img
  );
}
