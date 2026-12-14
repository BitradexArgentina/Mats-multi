import { PlanOffer } from "@/components/plan-offer";
import type { matsOffer } from "@/lib/business";
import { daysLeft, isLive } from "@/lib/features";
import type { createClient } from "@/lib/supabase/server";
import type { Business } from "@/types/db";

type Sb = Awaited<ReturnType<typeof createClient>>;

/** Cartel del plan arriba del panel: prueba (días que quedan), días de gracia, pausada o por vencer. */
export async function PlanBar({ slug, biz, offer, supabase }: { slug: string; biz: Business; offer: Awaited<ReturnType<typeof matsOffer>>; supabase: Sb }) {
  const left = daysLeft(biz);
  if (left == null) return null;
  const trial = biz.plan === "free";
  const live = isLive(biz);
  // Fuera de la prueba solo avisamos los últimos 5 días.
  if (!trial && live && left > 5) return null;
  const pay = <PlanOffer slug={slug} name={biz.name} businessId={biz.id} supabase={supabase} mp={offer.mp} />;
  const n = (x: number) => `${x} ${x === 1 ? "día" : "días"}`;
  let tone = "border-[var(--gold-line)]";
  let icon = "⭐";
  let title = "";
  let text: React.ReactNode = null;
  if (!live) {
    const { data: w } = await supabase.rpc("biz_wins", { p_business: biz.id });
    tone = "border-red-400/40";
    icon = "⏸️";
    title = "Tu tienda está en pausa";
    text = (
      <>
        Tus clientes ven «no disponible por el momento». <b className="text-[var(--ink)]">No se borró nada</b>
        {w && w.turnos > 0 ? `: tus ${w.turnos} reservas y ${w.clientas} clientes te esperan` : ": tus servicios y tus datos te esperan"}. Activala y vuelve al instante.
      </>
    );
  } else if (left <= 0) {
    tone = "border-amber-300/40";
    icon = "⏳";
    title = trial ? "Terminó tu prueba gratis" : "Venció tu plan";
    text = (
      <>
        Te dejamos todo abierto <b className="brand">{n(Math.max(1, offer.grace + left))} más</b> para que no pierdas reservas. Activá tu plan y sigue todo igual.
      </>
    );
  } else if (trial) {
    const total = Math.max(left, offer.trial || 15);
    const pct = Math.round(((total - left) / total) * 100);
    return (
      <details className="card mt-3 overflow-hidden border-[var(--gold-line)] text-sm" open={left <= 3}>
        <summary className="cursor-pointer list-none space-y-2 p-3.5 [&::-webkit-details-marker]:hidden">
          <span className="flex items-center justify-between gap-2">
            <span>
              <small className="eyebrow block !text-[9.5px]">Prueba gratis</small>
              <b className="text-[15px]">
                Te quedan <span className="brand">{n(left)}</span>
              </b>
            </span>
            <span className="chip !h-8 shrink-0 text-[12.5px]">Activar plan ▾</span>
          </span>
          <span className="block h-1.5 overflow-hidden rounded-full bg-[var(--s2)]">
            <i className="block h-full rounded-full [background:var(--metal)]" style={{ width: `${pct}%` }} />
          </span>
        </summary>
        <div className="space-y-2 border-t border-[var(--hair)] p-3.5">
          {offer.early > 0 && (
            <p className="text-[13px]">
              ⚡ Si activás <b>antes de que termine la prueba</b>, tenés <b className="brand">{offer.early}% de descuento</b>.
            </p>
          )}
          {pay}
        </div>
      </details>
    );
  } else {
    icon = "📅";
    title = `Tu plan vence en ${n(left)}`;
    text = <>Renová con un toque y los días se suman solos. No se corta nada.</>;
  }
  return (
    <div className={`card mt-3 space-y-3 p-3.5 text-sm ${tone}`}>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--s2)] text-[18px]">{icon}</span>
        <span className="min-w-0">
          <b className="block text-[15.5px] leading-tight">{title}</b>
          <span className="mt-1 block text-[13px] leading-snug text-[var(--soft)]">{text}</span>
        </span>
      </div>
      {pay}
    </div>
  );
}
