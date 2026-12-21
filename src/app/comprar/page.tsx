import { MatsBrand } from "@/components/mats-brand";
import { matsBank, matsOffer, planDefaults, planMeta } from "@/lib/business";
import { planList } from "@/lib/features";
import { planLimits } from "@/lib/plan-sales";
import { BuyFlow, type BuyPlan } from "./buy-flow";

export const metadata = { title: "Contratar Multi Mats" };

export default async function Page() {
  const [meta, o, bank, defs] = await Promise.all([planMeta(), matsOffer(), matsBank(), planDefaults()]);
  const plans: BuyPlan[] = Object.entries(meta)
    .filter(([, v]) => v?.label && Number(v.price) > 0)
    .sort((a, b) => (a[1].order ?? 9) - (b[1].order ?? 9))
    .map(([k, v]) => ({ k, label: String(v.label), hint: v.hint ?? "", price: Number(v.price), pros: Math.max(1, Number(v.pros) || 1), proPrice: v.extra_off ? 0 : Number(v.pro_price) || 0, lim: planLimits(v, planList(k, defs).includes("academia")) }));
  return (
    <main className="store mx-auto w-full max-w-md flex-1 space-y-5 px-5 pb-16 pt-8 lg:max-w-xl">
      <MatsBrand link className="w-28" />
      <div className="space-y-1">
        <p className="eyebrow">Contratar plan</p>
        <h1 className="title-grad text-[34px] leading-tight">Activá tu plan en 3 pasos</h1>
        <p className="text-[14.5px] text-[var(--soft)]">Elegí el plan, completá tus datos y pagá. Con Mercado Pago tu tienda se activa al instante; por transferencia, apenas aprobamos el comprobante. El acceso te llega por mail.</p>
      </div>
      {plans.length ? (
        <BuyFlow plans={plans} mp={o.mp} wa={o.wa} months={o.months} bank={bank} tpct={o.tpct} />
      ) : (
        <p className="card p-4 text-sm text-[var(--soft)]">Los planes se están actualizando. Escribinos por WhatsApp y te ayudamos.</p>
      )}
    </main>
  );
}
