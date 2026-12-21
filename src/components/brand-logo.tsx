/* eslint-disable @next/next/no-img-element */

/**
 * Logo que sube cada negocio, integrado al fondo de la web:
 * el fondo oscuro del archivo se funde con la página (lighten) y los bordes se difuminan.
 */
export function BrandLogo({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return <img src={src} alt={alt} className={`logo-blend object-contain ${className}`} />;
}
