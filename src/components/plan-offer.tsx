import { AbonoPay } from "@/components/abono-pay";
import { formatPrice } from "@/lib/format";
import { MatsWa } from "@/components/mats-wa";
import type { createClient } from "@/lib/supabase/server";

type Sb = Awaited<ReturnType<typeof createClient>>;

/**
 * Botones para activar el plan: por mes y por año (2 meses gratis), con el precio real de la tienda
 * (precio fundador y descuento por pagar durante la prueba ya aplicados por la base).
 */
export async function PlanOffer({ slug, name, businessId, supabase, mp }: { slug: string; name: string; businessId: string; supabase: Sb; mp: boolean }) {
  const { data: q } = await supabase.rpc("abono_quote", { p_business: businessId });
  const wa = <MatsWa label="Activar mi plan por WhatsApp" text={`¡Hola Multi Mats! Soy de ${name} (/${slug}). Quiero activar mi plan.`} />;
  if (!q?.month || !mp) return wa;
  const free = q.months < 12 ? 12 - q.months : 0;
  const off = q.list && q.month < q.list ? Math.round((1 - q.month / q.list) * 100) : 0;
  return (
    <div className="space-y-2">
      {(off > 0 || q.founder) && (
        <p className="text-[13px]">
          {q.founder && <span className="mr-1.5 rounded-full border border-[var(--gold-line)] px-2 py-0.5 text-[11px] font-semibold text-[var(--pk)]">Precio fundador</span>}
          {off > 0 && q.list && (
            <>
              <s className="muted">{formatPrice(q.list, "ARS")}</s> <b className="brand">{formatPrice(q.month, "ARS")}</b> por mes
            </>
          )}
        </p>
      )}
      {wa}
      <AbonoPay slug={slug} outline label={`Pagar ${formatPrice(q.month, "ARS")} al mes con Mercado Pago`} />
      {q.year && (
        <AbonoPay slug={slug} period="year" outline label={`1 año por ${formatPrice(q.year, "ARS")}${free > 0 ? ` (${free} meses gratis)` : ""}`} />
      )}
      <p className="muted text-[11.5px]">Con Mercado Pago se activa solo, al instante.</p>
    </div>
  );
}
