import Link from "next/link";
import { AbonoPay } from "@/components/abono-pay";
import { GratisBar } from "@/components/gratis-bar";
import { Soc } from "@/components/icons";
import { gratisOffer, type matsOffer } from "@/lib/business";
import { daysLeft, isLive } from "@/lib/features";
import { formatPrice } from "@/lib/format";
import type { createClient } from "@/lib/supabase/server";
import { waLink } from "@/lib/whatsapp";
import type { Business } from "@/types/db";

type Sb = Awaited<ReturnType<typeof createClient>>;

/**
 * Aviso del plan arriba del panel (prueba, días de gracia, pausa o por vencer): estado en una línea,
 * el precio con el descuento bien visible y dos botones rápidos (Mercado Pago y WhatsApp).
 * El detalle completo (1 año, transferencia, plan siguiente) está en Mi cuenta → Plan.
 */
export async function PlanBar({ slug, biz, offer, supabase }: { slug: string; biz: Business; offer: Awaited<ReturnType<typeof matsOffer>>; supabase: Sb }) {
  if (biz.plan === "gratis") return <GratisBar slug={slug} biz={biz} supabase={supabase} />;
  const left = daysLeft(biz);
  if (left == null) return null;
  // Compra desde la página de ventas sin pago acreditado: no es una prueba gratis (el aviso completo está en el panel).
  if (biz.buy_at && biz.plan === "free") return <UnpaidBar slug={slug} biz={biz} supabase={supabase} />;
  const trial = biz.plan === "free";
  const live = isLive(biz);
  // Fuera de la prueba solo avisamos los últimos 5 días.
  if (!trial && live && left > 5) return null;
  const [{ data: q }, gratis] = await Promise.all([supabase.rpc("abono_quote", { p_business: biz.id }), trial && biz.tier !== "academia" ? gratisOffer() : null]);
  const n = (x: number) => `${x} ${x === 1 ? "día" : "días"}`;
  let tone = "border-[var(--gold-line)]";
  let dot = "bg-[var(--pk)]";
  let title: React.ReactNode;
  if (!live) {
    tone = "border-red-400/45";
    dot = "bg-red-400";
    title = "Tu tienda está en pausa · no se borró nada";
  } else if (left <= 0) {
    tone = "border-amber-300/45";
    dot = "bg-amber-300";
    const more = n(Math.max(1, offer.grace + left));
    title = gratis?.open ? `Terminó tu prueba · en ${more} pasás al plan ${gratis.label}` : `${trial ? "Terminó tu prueba" : "Venció tu plan"} · abierta ${more} más`;
  } else if (trial) {
    title = (
      <>
        Prueba gratis: te quedan <span className="brand">{n(left)}</span>
      </>
    );
  } else {
    title = `Tu plan vence en ${n(left)}`;
  }
  const tier = String(q?.tier ?? "pro");
  const label = q?.plans?.[tier]?.label ?? "Multi Mats";
  const month = Number(q?.month ?? 0);
  const list = Number(q?.list ?? 0);
  const save = list > month ? list - month : 0;
  const pct = save ? Math.round((save / list) * 100) : 0;
  const founder = Boolean(q?.founder) && Number(q?.fpct ?? 0) > 0;
  const waText = `¡Hola Multi Mats! Soy de ${biz.name} (/${slug}). Quiero activar mi plan ${label}.`;
  return (
    <div className={`card mt-3 space-y-2.5 !rounded-2xl p-3 text-sm ${tone}`}>
      <div className="flex items-center gap-2.5">
        <i className={`h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
        <b className="min-w-0 flex-1 text-[13.5px] leading-tight">{title}</b>
        <Link href={`/${slug}/admin/cuenta#plan`} className="shrink-0 text-[12px] font-semibold text-[var(--pk)]">
          Ver planes
        </Link>
      </div>
      {month > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--hair)] bg-[var(--s1)] px-3 py-2.5">
          <span className="min-w-0">
            <small className="muted block text-[11px]">Plan {label}</small>
            <span className="flex items-baseline gap-2">
              <b className="price text-[26px] leading-none">{formatPrice(month, "ARS")}</b>
              <small className="muted text-[12px]">/mes</small>
            </span>
            {save > 0 && <s className="muted text-[12px]">{formatPrice(list, "ARS")}</s>}
          </span>
          {pct > 0 && (
            <span className="shrink-0 rounded-xl [background:var(--metal)] px-2.5 py-1.5 text-center leading-tight text-[#17130b]">
              <b className="block text-[20px]">−{pct}%</b>
              <small className="block text-[10.5px] font-semibold">{founder ? "Precio fundador" : "Pagando ahora"}</small>
            </span>
          )}
        </div>
      )}
      {save > 0 && (
        <p className="text-center text-[12px] text-[var(--soft)]">
          Ahorrás <b className="brand">{formatPrice(save, "ARS")} por mes</b>
          {founder ? ", para siempre." : "."}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        {offer.mp && month > 0 ? (
          // eslint-disable-next-line @next/next/no-img-element
          <AbonoPay slug={slug} label="Mercado Pago" className="!min-h-11 !gap-2 !px-2 !text-[14px]" icon={<img src="/pay/mp-manos.webp" width={26} height={20} alt="" aria-hidden="true" />} />
        ) : (
          <Link href={`/${slug}/admin/cuenta#plan`} className="btn btn-primary !min-h-11 !px-2 !text-[14px]">
            Activar plan
          </Link>
        )}
        {offer.wa ? (
          <a href={waLink(offer.wa, waText)} target="_blank" rel="noopener" className="btn btn-outline !min-h-11 !gap-2 !px-2 !text-[14px]">
            <Soc k="wa" size={22} /> WhatsApp
          </a>
        ) : (
          <Link href={`/${slug}/admin/cuenta#plan`} className="btn btn-outline !min-h-11 !px-2 !text-[14px]">
            Transferencia
          </Link>
        )}
      </div>
    </div>
  );
}

/** Plan contratado esperando el pago (lo ve Mats al entrar a la tienda; el dueño ve el aviso completo). */
async function UnpaidBar({ slug, biz, supabase }: { slug: string; biz: Business; supabase: Sb }) {
  const { data: q } = await supabase.rpc("abono_quote", { p_business: biz.id });
  const label = q?.plans?.[String(q?.tier ?? "pro")]?.label ?? "Multi Mats";
  return (
    <div className="card mt-3 flex items-center gap-2.5 !rounded-2xl border-amber-300/45 p-3 text-sm">
      <i className="h-2 w-2 shrink-0 rounded-full bg-amber-300" aria-hidden="true" />
      <b className="min-w-0 flex-1 text-[13.5px] leading-tight">
        Plan {label} contratado · {q?.pending ? "pago en revisión" : "falta acreditar el pago"}
      </b>
      <Link href={`/${slug}/admin/cuenta#plan`} className="shrink-0 text-[12px] font-semibold text-[var(--pk)]">
        Ver plan
      </Link>
    </div>
  );
}
