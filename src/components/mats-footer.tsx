/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { nowMs } from "@/lib/slots";

/** Pie de todas las tiendas y academias: derechos, términos y el logo oficial de Mats con su lema. */
export function MatsFooter({ slug, name }: { slug: string; name: string }) {
  return (
    <footer className="border-t border-[var(--hair)] px-4 pb-5 pt-4 text-[11.5px] text-[var(--soft)]">
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-3 text-center lg:max-w-6xl">
        <p className="leading-snug">
          © {new Date(nowMs()).getFullYear()} {name}. Todos los derechos reservados ·{" "}
          <Link href={`/${slug}/terminos`} className="underline-offset-2 hover:underline">
            Términos y condiciones
          </Link>
        </p>
        <Link href="/" aria-label="Mats · Estrategia. Creación. Evolución." className="block opacity-90 transition hover:opacity-100">
          <img src="/brand/mats-logo-foot.webp" alt="Mats · Estrategia. Creación. Evolución." width={600} height={217} className="mats-foot-logo h-auto w-[150px]" />
        </Link>
      </div>
    </footer>
  );
}
