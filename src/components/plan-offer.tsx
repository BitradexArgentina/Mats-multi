import { AbonoPay } from "@/components/abono-pay";
import { formatPrice } from "@/lib/format";
import { MatsWa } from "@/components/mats-wa";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type Sb = Awaited<ReturnType<typeof createClient>>;

async function pickTier(slug: string, businessId: string, tier: string) {
  "use server";
  const supabase = await createClient();
  await supabase.rpc("abono_set_tier", { p_business: businessId, p_tier: tier });
  revalidatePath(`/${slug}/admin`, "layout");
}

/**
 * Botones para activar el plan: por mes y por año (2 meses gratis), con el precio real de la tienda
 * (precio fundador y descuento por pagar durante la prueba ya aplicados por la base).
 */
export async function PlanOffer({ slug, name, businessId, supabase, mp, pick = false, canPick = false }: { slug: string; name: string; businessId: string; supabase: Sb; mp: boolean; pick?: boolean; canPick?: boolean }) {
  const { data: q } = await supabase.rpc("abono_quote", { p_business: businessId });
  const plans = Object.entries(q?.plans ?? {})
    .filter(([, v]) => v?.label && Number(v.price) > 0)
    .sort((a, b) => (a[1].order ?? 9) - (b[1].order ?? 9));
  const picker =
    pick && canPick && plans.length > 1 ? (
      <div className="space-y-1.5">
        <p className="muted text-[13px]">Elegí el plan que querés activar:</p>
        {plans.map(([k, v]) => {
          const on = k === (q?.tier ?? "pro");
          return (
            <form key={k} action={pickTier.bind(null, slug, businessId, k)}>
              <button
                disabled={on}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left text-sm ${on ? "border-[var(--pk)] bg-[var(--s1)]" : "border-[var(--hair)]"}`}
              >
                <span className="min-w-0">
                  <b className="block">{v.label}{on ? " · elegido" : ""}</b>
                  <small className="muted block">{v.hint}</small>
                </span>
                <b className="shrink-0 brand">{formatPrice(Number(v.price), "ARS")}</b>
              </button>
            </form>
          );
        })}
      </div>
    ) : null;
  const wa = <MatsWa label="Activar mi plan por WhatsApp" text={`¡Hola Multi Mats! Soy de ${name} (/${slug}). Quiero activar mi plan.`} />;
  if (!q?.month || !mp)
    return (
      <>
        {picker}
        {wa}
      </>
    );
  const free = q.months < 12 ? 12 - q.months : 0;
  const off = q.list && q.month < q.list ? Math.round((1 - q.month / q.list) * 100) : 0;
  return (
    <div className="space-y-2">
      {picker}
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
