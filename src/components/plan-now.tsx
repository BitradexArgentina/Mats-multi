import Link from "next/link";
import { IconArrow, IconCheck } from "@/components/icons";
import { planDefaults } from "@/lib/business";
import { formatPrice } from "@/lib/format";
import { nextPlan } from "@/lib/plan-sales";
import type { createClient } from "@/lib/supabase/server";
import type { AbonoQuote, Business } from "@/types/db";

type Sb = Awaited<ReturnType<typeof createClient>>;

/** Inicio, plan pago: el plan vigente (sin «prueba gratis») y una invitación al plan siguiente con su precio. */
export async function PlanNow({ slug, biz, supabase }: { slug: string; biz: Business; supabase: Sb }) {
  if (biz.plan === "free") return null;
  const [{ data }, defs] = await Promise.all([supabase.rpc("abono_quote", { p_business: biz.id }), planDefaults()]);
  const q = (data ?? null) as AbonoQuote | null;
  if (!q?.live) return null;
  const tier = q.tier ?? "pro";
  const meta = q.plans ?? {};
  const up = nextPlan(tier, meta as Parameters<typeof nextPlan>[1], defs as Record<string, readonly string[]>);
  const until = q.until ? new Date(q.until).toLocaleDateString("es-AR", { day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" }) : "";
  return (
    <div className="card space-y-3 p-4">
      <div className="flex items-center gap-2.5">
        <i className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <b className="block text-[15px]">Plan {meta[tier]?.label ?? "Multi Mats"} activo</b>
          <small className="muted block text-[12.5px]">{until ? `Vigente hasta el ${until}` : "Sin vencimiento"}</small>
        </span>
        <Link href={`/${slug}/admin/cuenta#plan`} className="shrink-0 text-[12.5px] font-semibold text-[var(--pk)]">
          Mi plan
        </Link>
      </div>
      {up && (
        <Link href={`/${slug}/admin/cuenta#plan`} className="block space-y-2 rounded-xl border border-[var(--gold-soft)] bg-[rgba(212,170,85,.05)] p-3">
          <span className="flex items-start justify-between gap-2">
            <span>
              <small className="eyebrow block !text-[9.5px]">Para crecer</small>
              <b className="block text-[14.5px]">Plan {up.label}</b>
            </span>
            <span className="shrink-0 text-right text-[12px] text-[var(--soft)]">
              <b className="brand block text-[15px]">{formatPrice(up.price, "ARS")}</b>por mes
            </span>
          </span>
          <ul className="grid gap-1 text-[12.5px] sm:grid-cols-2">
            {up.adds.slice(0, 4).map((t) => (
              <li key={t} className="flex items-start gap-1.5">
                <span className="mt-0.5 text-[var(--pk)]">
                  <IconCheck size={12} />
                </span>
                {t}
              </li>
            ))}
          </ul>
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--pk)]">
            Ver el plan y subir (pagás solo la diferencia) <IconArrow size={14} />
          </span>
        </Link>
      )}
    </div>
  );
}
