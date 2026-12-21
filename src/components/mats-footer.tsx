/* eslint-disable @next/next/no-img-element */
import Link from "@/components/link";

/**
 * Pie de todas las tiendas: mismo diseño que el de las academias (nombre · link, logo de Mats
 * y la invitación a conocer Multi Mats).
 * En las tiendas del plan Gratis va el sello «Hecho con Multi Mats», que cuenta quién lo recomendó.
 */
export function MatsFooter({ slug, name, gratis = false }: { slug: string; name: string; gratis?: boolean }) {
  const home = gratis ? `/?ref=${slug}` : "/";
  return (
    <footer className="border-t border-[var(--hair)] px-4 pb-2.5 pt-3.5 text-center text-[12px] text-[var(--soft)]">
      <div className="mx-auto max-w-3xl lg:max-w-6xl">
        <span>{name} · </span>
        <Link href={`/${slug}/terminos`} className="text-[var(--pk)]">
          Términos y condiciones
        </Link>
        <Link href={home} aria-label="Multi Mats: creá tu tienda gratis" className="mx-auto mt-2 block w-[118px] opacity-[.92]">
          <img src="/brand/mats-logo-foot.webp" alt="Mats · Estrategia. Creación. Evolución." width={600} height={217} loading="lazy" decoding="async" className="mats-foot-logo block h-auto w-full" />
        </Link>
        {gratis ? (
          <Link href={home} className="mx-auto mt-1.5 inline-block rounded-full border border-[var(--hair2)] px-3 py-1 text-[11px]">
            Hecho con <b className="font-semibold text-[var(--pk)]">Multi Mats</b>
          </Link>
        ) : (
          <Link href={home} className="mx-auto mt-1 block max-w-[270px] text-[11px] leading-[1.45]">
            Tocá el logo y conocé Multi Mats: <b className="font-semibold text-[var(--pk)]">creá tu tienda o tu academia gratis</b>.
          </Link>
        )}
      </div>
    </footer>
  );
}
