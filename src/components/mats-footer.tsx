/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { nowMs } from "@/lib/slots";

/** Pie fino de todas las tiendas: derechos, términos y firma de Multi Mats con su WhatsApp. */
export function MatsFooter({ slug, name, phone }: { slug: string; name: string; phone: string }) {
  const wa = phone ? `https://wa.me/${phone.length <= 10 ? `549${phone}` : phone}?text=${encodeURIComponent("Hola Multi Mats, quiero mi tienda online 🙌")}` : "";
  return (
    <footer className="border-t border-[var(--hair)] px-4 py-4 text-[11.5px] text-[var(--soft)]">
      <div className="mx-auto flex max-w-3xl flex-wrap lg:max-w-6xl items-center justify-between gap-x-4 gap-y-2">
        <p className="leading-snug">
          © {new Date(nowMs()).getFullYear()} {name}. Todos los derechos reservados ·{" "}
          <Link href={`/${slug}/terminos`} className="underline-offset-2 hover:underline">
            Términos y condiciones
          </Link>
        </p>
        <a href={wa || "/"} target={wa ? "_blank" : undefined} rel="noreferrer" className="flex items-center gap-2 text-[var(--ink)]">
          <span className="opacity-70">Desarrollado por</span>
          <img src="/brand/mats-mark-sm.png" alt="Multi Mats" className="h-6 w-auto" />
          <b className="font-semibold">Multi Mats</b>
          {phone && <span className="opacity-70">· WhatsApp {phone}</span>}
        </a>
        <Link href="/" className="w-full rounded-xl border border-[var(--gold-soft)] px-3 py-2 text-center text-[12px] text-[var(--ink)] transition hover:border-[var(--gold-line)]">
          ¿Querés tu tienda de turnos o tu academia online? <b className="text-[var(--pk)]">Creala gratis con Multi Mats</b>
        </Link>
      </div>
    </footer>
  );
}
