import { AbonoPay } from "@/components/abono-pay";
import { AbonoTransfer } from "@/components/abono-transfer";
import { matsBank, matsOffer } from "@/lib/business";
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

async function setExtra(slug: string, businessId: string, n: number) {
  "use server";
  const supabase = await createClient();
  await supabase.rpc("abono_set_extra", { p_business: businessId, p_n: Math.max(0, Math.min(30, n)) });
  revalidatePath(`/${slug}/admin`, "layout");
}

/**
 * Botones para activar el plan: por mes y por año (2 meses gratis), con el precio real de la tienda
 * (precio fundador y descuento por pagar durante la prueba ya aplicados por la base).
 */
export async function PlanOffer({ slug, name, businessId, supabase, mp, pick = false, canPick = false }: { slug: string; name: string; businessId: string; supabase: Sb; mp: boolean; pick?: boolean; canPick?: boolean }) {
  const [{ data: q }, bank, offer] = await Promise.all([supabase.rpc("abono_quote", { p_business: businessId }), matsBank(), matsOffer()]);
  const cur = q?.plans?.[q?.tier ?? "pro"];
  const extra = Number(q?.extra ?? 0);
  const proPrice = Number(cur?.pro_price ?? 0);
  // Profesionales: los que trae el plan + los extra que suma el dueño (cada uno suma al abono).
  const pros = pick ? (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--hair)] p-3 text-sm">
      <span className="min-w-0">
        <b className="block">{Number(q?.pros ?? 1) + extra} profesionales</b>
        <small className="muted block">
          {q?.pros ?? 1} incluidos en tu plan{extra ? ` + ${extra} extra` : ""}
          {proPrice > 0 ? ` · cada extra suma ${formatPrice(proPrice, "ARS")} por mes y se habilita con el pago` : ""}
        </small>
      </span>
      {proPrice > 0 && (
        <span className="flex shrink-0 items-center gap-1.5">
          <form action={setExtra.bind(null, slug, businessId, extra - 1)}>
            <button disabled={!extra} aria-label="Quitar profesional" className="grid h-9 w-9 place-items-center rounded-full border border-[var(--line)] text-lg disabled:opacity-30">−</button>
          </form>
          <form action={setExtra.bind(null, slug, businessId, extra + 1)}>
            <button aria-label="Sumar profesional" className="grid h-9 w-9 place-items-center rounded-full border border-[var(--pk)] text-lg text-[var(--pk)]">+</button>
          </form>
        </span>
      )}
    </div>
  ) : null;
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
      <div className="space-y-2">
        {picker}
        {pros}
        {wa}
        {pick && q?.month ? <AbonoTransfer businessId={businessId} bank={bank} month={q.month} year={q.year} months={q.months} wa={offer.wa} name={name} slug={slug} /> : null}
      </div>
    );
  const free = q.months < 12 ? 12 - q.months : 0;
  const off = q.list && q.month < q.list ? Math.round((1 - q.month / q.list) * 100) : 0;
  return (
    <div className="space-y-2">
      {picker}
      {pros}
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
      {pick && <AbonoTransfer businessId={businessId} bank={bank} month={q.month} year={q.year} months={q.months} wa={offer.wa} name={name} slug={slug} />}
      <p className="muted text-[11.5px]">Con Mercado Pago se activa solo, al instante. Por transferencia, cuando revisamos el comprobante.</p>
    </div>
  );
}
