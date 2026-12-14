import { formatPrice } from "@/lib/format";
import { STEPS, heat, stepText, trialStep } from "@/lib/trial-steps";
import { waLink } from "@/lib/whatsapp";
import type { createClient } from "@/lib/supabase/server";

type Sb = Awaited<ReturnType<typeof createClient>>;
const DAY = 864e5;

const fmtAgo = (iso: string | null, now: number) => {
  if (!iso) return "nunca entró";
  const d = Math.floor((now - new Date(iso).getTime()) / DAY);
  return d <= 0 ? "entró hoy" : d === 1 ? "entró ayer" : `entró hace ${d} días`;
};

/**
 * Panel maestro → Seguimiento: las tiendas en prueba ordenadas por lo enganchadas que están (termómetro),
 * con el mensaje de WhatsApp que les toca hoy listo para mandar con un toque.
 */
export async function Seguimiento({ supabase }: { supabase: Sb }) {
  const [{ data: rows, error }, { data: offer }] = await Promise.all([supabase.rpc("platform_trials"), supabase.rpc("mats_offer")]);
  if (error) return <p className="card p-3 text-sm text-red-300">No se pudo cargar: {error.message}</p>;
  const o = (offer ?? {}) as { early?: number; grace?: number; fpct?: number; left?: number };
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const list = (rows ?? [])
    .filter((r) => r.slug !== "demo")
    .map((r) => ({ ...r, h: heat(r, now), step: trialStep(r.created_at, r.active_until, now) }))
    .sort((a, b) => b.h - a.h || (a.active_until ?? "").localeCompare(b.active_until ?? ""));
  const HEAT = ["❄️ Fría", "🌤️ Tibia", "🔥 Caliente", "🔥🔥 Muy caliente"];
  return (
    <section className="space-y-3">
      <h1 className="title-grad text-3xl">Seguimiento</h1>
      <p className="muted text-sm">
        Tiendas en prueba o vencidas, de la más enganchada a la más fría. Cada una tiene el mensaje de WhatsApp que le toca hoy: tocás y se abre listo para mandar. Los mismos avisos les llegan solos por email una vez por día.
      </p>
      {list.length === 0 && <p className="card p-4 text-sm">No hay tiendas en prueba ahora.</p>}
      <ul className="space-y-2.5">
        {list.map((r) => {
          const left = r.active_until ? (new Date(r.active_until).getTime() - now) / DAY : 99;
          const text = stepText(r.step, {
            name: r.name,
            slug: r.slug,
            left,
            turnos: r.turnos,
            early: ["d12", "fin"].includes(r.step) ? (o.early ?? 0) : 0,
            grace: o.grace ?? 0,
            founder: (o.fpct ?? 0) > 0 && (o.left ?? 0) > 0 ? `${o.fpct}% de descuento en tu plan, para siempre` : undefined,
          });
          const label = STEPS.find((s) => s.key === r.step)?.label ?? r.step;
          return (
            <li key={r.id} className="card space-y-2.5 p-3.5 text-sm">
              <div className="flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <b className="block truncate text-[15px]">{r.name}</b>
                  <span className="muted block truncate text-xs">
                    /{r.slug} · {r.email ?? "sin email"} · {fmtAgo(r.last_in, now)}
                  </span>
                </span>
                <span className="shrink-0 rounded-full border border-[var(--gold-line)] px-2 py-0.5 text-[11.5px] font-semibold">{HEAT[r.h]}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11.5px]">
                <span className="chip !h-7">{r.servicios > 0 ? `✅ ${r.servicios} servicios` : "⬜ sin servicios"}</span>
                <span className="chip !h-7">{r.logo ? "✅ logo propio" : "⬜ sin logo"}</span>
                <span className="chip !h-7">{r.turnos > 0 ? `✅ ${r.turnos} reservas · ${formatPrice(r.plata, "ARS")}` : "⬜ sin reservas"}</span>
                <span className="chip !h-7">
                  {left > 0 ? `⏳ quedan ${Math.ceil(left)} días` : r.status === "active" ? "⌛ en días de gracia" : "⏸️ pausada"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-[var(--hair)] pt-2.5">
                <span className="text-[12.5px]">
                  Le toca: <b className="brand">{label}</b>
                </span>
                {r.phone ? (
                  <a href={waLink(r.phone, text)} target="_blank" rel="noopener" className="btn btn-primary !min-h-10 !w-auto shrink-0 px-4 text-[13px]">
                    💬 Mandar WhatsApp
                  </a>
                ) : (
                  <span className="muted text-xs">sin teléfono</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
