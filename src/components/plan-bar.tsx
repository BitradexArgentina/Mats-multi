import Link from "next/link";
import type { matsOffer } from "@/lib/business";
import { daysLeft, isLive } from "@/lib/features";
import type { Business } from "@/types/db";

/**
 * Aviso del plan arriba del panel: una sola franja chica (prueba, días de gracia, pausa o por vencer)
 * con el botón «Activar». El detalle con precios y el plan siguiente está en Mi cuenta → Plan.
 */
export function PlanBar({ slug, biz, offer }: { slug: string; biz: Business; offer: Awaited<ReturnType<typeof matsOffer>> }) {
  const left = daysLeft(biz);
  if (left == null) return null;
  const trial = biz.plan === "free";
  const live = isLive(biz);
  // Fuera de la prueba solo avisamos los últimos 5 días.
  if (!trial && live && left > 5) return null;
  const n = (x: number) => `${x} ${x === 1 ? "día" : "días"}`;
  let tone = "border-[var(--gold-line)]";
  let dot = "bg-[var(--pk)]";
  let title: React.ReactNode;
  let sub = "";
  let cta = "Activar";
  if (!live) {
    tone = "border-red-400/45";
    dot = "bg-red-400";
    title = trial ? "Tu tienda está en pausa" : "Tu plan está en pausa";
    sub = "No se borró nada. Activala y vuelve al instante.";
  } else if (left <= 0) {
    tone = "border-amber-300/45";
    dot = "bg-amber-300";
    title = trial ? "Terminó tu prueba gratis" : "Venció tu plan";
    sub = `Queda abierta ${n(Math.max(1, offer.grace + left))} más.`;
    if (!trial) cta = "Renovar";
  } else if (trial) {
    title = (
      <>
        Prueba gratis: <span className="brand">{n(left)}</span>
      </>
    );
    sub = offer.fpct > 0 && offer.left > 0 ? `Precio fundador: −${offer.fpct}% para siempre.` : offer.early > 0 ? `${offer.early}% menos si activás antes.` : "Activá cuando quieras, no se pierde nada.";
  } else {
    title = `Tu plan vence en ${n(left)}`;
    sub = "Renová y los días se suman solos.";
    cta = "Renovar";
  }
  return (
    <div className={`card mt-3 flex items-center gap-3 !rounded-2xl px-3.5 py-2.5 text-sm ${tone}`}>
      <i className={`h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
      <span className="min-w-0 flex-1 leading-tight">
        <b className="block text-[13.5px]">{title}</b>
        <small className="muted mt-0.5 block text-[11.5px] leading-snug">{sub}</small>
      </span>
      <Link href={`/${slug}/admin/cuenta#plan`} className="btn btn-primary !min-h-9 !w-auto shrink-0 !px-4 !text-[13px]">
        {cta}
      </Link>
    </div>
  );
}
