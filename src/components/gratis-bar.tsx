import Link from "next/link";
import { wakeStore } from "@/components/gratis-actions";
import type { createClient } from "@/lib/supabase/server";
import type { Business, GratisUse } from "@/types/db";

type Sb = Awaited<ReturnType<typeof createClient>>;

/** Panel del dueño en el plan Gratis: cuánto usó del mes, aviso al llegar a un tope y cómo sumar más. */
export async function GratisBar({ slug, biz, supabase }: { slug: string; biz: Business; supabase: Sb }) {
  const { data: u } = await supabase.rpc("gratis_use", { p_business: biz.id });
  return u ? <GratisBarView slug={slug} biz={biz} u={u} /> : null;
}

export function GratisBarView({ slug, biz, u }: { slug: string; biz: Pick<Business, "id" | "status">; u: GratisUse }) {
  const plans = `/${slug}/admin/cuenta#plan`;
  if (biz.status !== "active")
    return (
      <div className="card mt-3 space-y-2.5 !rounded-2xl border-amber-300/45 p-3 text-sm">
        <div className="flex items-center gap-2.5">
          <i className="h-2 w-2 shrink-0 rounded-full bg-amber-300" aria-hidden="true" />
          <b className="min-w-0 flex-1 text-[13.5px] leading-tight">Tu tienda está en pausa · no se borró nada</b>
        </div>
        {u.idle ? (
          <>
            <p className="muted text-[12.5px]">Se pausó porque pasó un tiempo sin uso. Reabrila y tus clientes vuelven a reservar.</p>
            <form action={wakeStore.bind(null, slug, biz.id)}>
              <button className="btn btn-primary !min-h-11 w-full !text-[14px]">Reabrir mi tienda</button>
            </form>
          </>
        ) : (
          <p className="muted text-[12.5px]">Escribile a Mats para reabrirla.</p>
        )}
      </div>
    );
  const full = u.max_turnos > 0 && u.turnos >= u.max_turnos;
  const near = !full && u.max_turnos > 0 && u.turnos >= u.max_turnos * 0.8;
  const itemsFull = u.max_items > 0 && u.items >= u.max_items;
  const meter = (label: string, n: number, max: number) => (
    <div className="min-w-0 flex-1">
      <span className="flex items-baseline justify-between gap-2 text-[12px]">
        <span className="muted">{label}</span>
        <b>{max > 0 ? `${n} de ${max}` : n}</b>
      </span>
      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white/10">
        <i className={`block h-full rounded-full ${max > 0 && n >= max ? "bg-amber-300" : "bg-[var(--pk)]"}`} style={{ width: max > 0 ? `${Math.min(100, Math.round((n / max) * 100))}%` : "0%" }} />
      </span>
    </div>
  );
  return (
    <div className={`card mt-3 space-y-2.5 !rounded-2xl p-3 text-sm ${full ? "border-amber-300/45" : "border-[var(--gold-line)]"}`}>
      <div className="flex items-center gap-2.5">
        <i className={`h-2 w-2 shrink-0 rounded-full ${full ? "bg-amber-300" : "bg-emerald-400"}`} aria-hidden="true" />
        <b className="min-w-0 flex-1 text-[13.5px] leading-tight">Plan {u.label} · sin vencimiento</b>
        <Link href={plans} className="shrink-0 text-[12px] font-semibold text-[var(--pk)]">
          Ver planes
        </Link>
      </div>
      <div className="flex gap-4">
        {meter("Turnos este mes", u.turnos, u.max_turnos)}
        {meter("Servicios", u.items, u.max_items)}
      </div>
      {full && <p className="text-[12.5px]">Llegaste a los {u.max_turnos} turnos de este mes. Los que ya tenés siguen en pie; para recibir más ahora, sumá un plan. El 1 vuelve a cero.</p>}
      {near && <p className="muted text-[12.5px]">Te quedan {u.max_turnos - u.turnos} turnos este mes.</p>}
      {u.hidden > 0 && (
        <p className="muted text-[12.5px]">
          {u.hidden === 1 ? "Hay 1 servicio oculto" : `Hay ${u.hidden} servicios ocultos`} porque tu plan muestra hasta {u.max_items}. No se borraron: vuelven al sumar un plan.
        </p>
      )}
      {(full || near || itemsFull || u.hidden > 0) && (
        <Link href={plans} className="btn btn-primary !min-h-11 !text-[14px]">
          Quiero más turnos y servicios
        </Link>
      )}
    </div>
  );
}
