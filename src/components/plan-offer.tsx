import { AbonoPay } from "@/components/abono-pay";
import { AbonoTransfer } from "@/components/abono-transfer";
import { matsBank, matsOffer, planDefaults } from "@/lib/business";
import { nextPlan } from "@/lib/plan-sales";
import { IconArrow, IconCheck } from "@/components/icons";
import Link from "next/link";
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
export async function PlanOffer({ slug, name, businessId, supabase, mp, pick = false, canPick = false, upgrade = true }: { slug: string; name: string; businessId: string; supabase: Sb; mp: boolean; pick?: boolean; canPick?: boolean; upgrade?: boolean }) {
  const [{ data: q }, bank, offer] = await Promise.all([supabase.rpc("abono_quote", { p_business: businessId }), matsBank(), matsOffer()]);
  const cur = q?.plans?.[q?.tier ?? "pro"];
  const extra = Number(q?.extra ?? 0);
  const proPrice = Number(cur?.pro_price ?? 0);
  // Mats puede apagar los profesionales extra por plan: el dueño solo puede quitar los que ya tenía.
  const extraOff = !!cur?.extra_off;
  // Profesionales: los que trae el plan + los extra que suma el dueño (cada uno suma al abono).
  const pros = pick ? (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--hair)] p-3 text-sm">
      <span className="min-w-0">
        <b className="block">{Number(q?.pros ?? 1) + extra} profesionales</b>
        <small className="muted block">
          {q?.pros ?? 1} incluidos en tu plan{extra ? ` + ${extra} extra` : ""}
          {proPrice > 0 && !extraOff ? ` · cada extra suma ${formatPrice(proPrice, "ARS")} por mes y se habilita con el pago` : ""}
        </small>
      </span>
      {proPrice > 0 && (!extraOff || extra > 0) && (
        <span className="flex shrink-0 items-center gap-1.5">
          <form action={setExtra.bind(null, slug, businessId, extra - 1)}>
            <button disabled={!extra} aria-label="Quitar profesional" className="grid h-9 w-9 place-items-center rounded-full border border-[var(--line)] text-lg disabled:opacity-30">−</button>
          </form>
          {!extraOff && (
            <form action={setExtra.bind(null, slug, businessId, extra + 1)}>
              <button aria-label="Sumar profesional" className="grid h-9 w-9 place-items-center rounded-full border border-[var(--pk)] text-lg text-[var(--pk)]">+</button>
            </form>
          )}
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
  const wa = <MatsWa outline={!!(q?.month && mp)} label={q?.month && mp ? "Consultar por WhatsApp" : "Activar mi plan por WhatsApp"} text={`¡Hola Multi Mats! Soy de ${name} (/${slug}). Quiero activar mi plan.`} />;
  const tier = String(q?.tier ?? "pro");
  const up = upgrade ? nextPlan(tier, (q?.plans ?? {}) as Parameters<typeof nextPlan>[1], (await planDefaults()) as Record<string, readonly string[]>) : null;
  const upBox = up ? (
    <div className="space-y-2 rounded-xl border border-[var(--gold-soft)] bg-[rgba(212,170,85,.05)] p-3">
      <div className="flex items-start justify-between gap-2">
        <span>
          <small className="eyebrow block !text-[9.5px]">Para crecer</small>
          <b className="block text-[14.5px]">Plan {up.label}</b>
        </span>
        <span className="shrink-0 text-right text-[12px] text-[var(--soft)]">
          <b className="brand block text-[14px]">{formatPrice(up.price, "ARS")}</b>por mes
        </span>
      </div>
      <p className="muted text-[12.5px]">Todo lo que ya tenés, más:</p>
      <ul className="grid gap-1 text-[13px] sm:grid-cols-2">
        {up.adds.slice(0, 6).map((t) => (
          <li key={t} className="flex items-start gap-1.5">
            <span className="mt-0.5 text-[var(--pk)]">
              <IconCheck size={13} />
            </span>
            {t}
          </li>
        ))}
      </ul>
      {up.adds.length > 6 && <p className="muted text-[12px]">y {up.adds.length - 6} herramientas más.</p>}
      <Link href={`/${slug}/admin/cuenta#plan`} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--pk)]">
        Ver planes y cambiar <IconArrow size={14} />
      </Link>
    </div>
  ) : null;
  if (!q?.month || !mp)
    return (
      <div className="space-y-2">
        {picker}
        {pros}
        {wa}
        {pick && q?.month ? <AbonoTransfer businessId={businessId} bank={bank} month={q.month} year={q.year} months={q.months} wa={offer.wa} name={name} slug={slug} /> : null}
        {upBox}
      </div>
    );
  const free = q.months < 12 ? 12 - q.months : 0;
  const off = q.list && q.month < q.list ? Math.round((1 - q.month / q.list) * 100) : 0;
  return (
    <div className="space-y-2">
      {picker}
      {pros}
      <div className="flex items-end justify-between gap-3 rounded-xl border border-[var(--hair)] bg-[var(--s1)] p-3">
        <span className="min-w-0">
          <small className="muted block text-[11px] uppercase tracking-[.14em]">Tu plan</small>
          <b className="block text-[16px] leading-tight">{cur?.label ?? "Multi Mats"}</b>
          {(q.founder || off > 0) && (
            <span className="mt-1 flex flex-wrap gap-1.5">
              {q.founder && Number(q.fpct) > 0 && <span className="rounded-full border border-[var(--gold-line)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--pk)]">Precio fundador −{q.fpct}%</span>}
              {!q.founder && off > 0 && <span className="rounded-full border border-[var(--gold-line)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--pk)]">−{off}% pagando ahora</span>}
            </span>
          )}
        </span>
        <span className="shrink-0 text-right leading-tight">
          {off > 0 && q.list && <s className="muted block text-[12px]">{formatPrice(q.list, "ARS")}</s>}
          <b className="price block text-[24px]">{formatPrice(q.month, "ARS")}</b>
          <small className="muted text-[11.5px]">por mes</small>
        </span>
      </div>
      <AbonoPay slug={slug} label={`Activar plan · ${formatPrice(q.month, "ARS")}/mes`} />
      {q.year && (
        <AbonoPay slug={slug} period="year" outline label={`Pagar 1 año${free > 0 ? ` · ${free} meses gratis` : ` · ${formatPrice(q.year, "ARS")}`}`} />
      )}
      {pick ? (
        <AbonoTransfer businessId={businessId} bank={bank} month={q.month} year={q.year} months={q.months} wa={offer.wa} name={name} slug={slug} />
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-0.5 text-[12.5px]">
          <Link href={`/${slug}/admin/cuenta#plan`} className="text-[var(--soft)] underline-offset-2 hover:underline">
            Pagar por transferencia
          </Link>
          <span className="text-[var(--hair2)]">·</span>
          <Link href={`/${slug}/admin/cuenta#plan`} className="text-[var(--soft)] underline-offset-2 hover:underline">
            Cambiar de plan
          </Link>
        </div>
      )}
      <p className="muted text-center text-[11.5px]">🔒 Se paga con Mercado Pago y se activa al instante{q.year ? ` (1 año: ${formatPrice(q.year, "ARS")})` : ""}. Por transferencia, cuando revisamos el comprobante.</p>
      {pick && wa}
      {upBox}
    </div>
  );
}
