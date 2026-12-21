import Link from "next/link";
import type { createClient } from "@/lib/supabase/server";
import { waLink } from "@/lib/whatsapp";
import type { GratisCfg, GratisRow } from "@/types/db";

type Sb = Awaited<ReturnType<typeof createClient>>;
type NumKey = Exclude<keyof GratisCfg, "on" | "label" | "hint">;

const LIMITS: [NumKey, string, string][] = [
  ["max_turnos", "Turnos por mes", "0 = sin límite"],
  ["max_items", "Servicios y productos", "0 = sin límite"],
  ["pros", "Profesionales", ""],
  ["photos", "Fotos por servicio", "de 1 a 8"],
  ["mails", "Mails por mes, por tienda", "al llegar, los turnos siguen entrando"],
];
const GUARD: [NumKey, string, string][] = [
  ["max_shops", "Máximo de tiendas Gratis", "al llegar, las pruebas vencidas se pausan"],
  ["day_cap", "Freno de mails por día", "de los 300 diarios de Multi Mats"],
];
const DAYS: [NumKey, string, string][] = [
  ["d1", "Primer aviso", "mail y lista «Sin uso»"],
  ["d2", "Segundo aviso", "avisa que se va a pausar"],
  ["d3", "Se pausa sola", "deja lugar, no se borra nada"],
  ["d4", "Lista para eliminar", "la borrás vos"],
];

/** Lee del formulario de Planes lo del plan Gratis (la base revisa los topes). */
export function gratisForm(form: FormData): Partial<GratisCfg> {
  const out: Partial<GratisCfg> = {
    on: form.get("g_on") === "on",
    label: String(form.get("g_label") ?? "").trim().slice(0, 30),
    hint: String(form.get("g_hint") ?? "").trim().slice(0, 110),
  };
  for (const [k] of [...LIMITS, ...GUARD, ...DAYS]) {
    const raw = String(form.get(`g_${k}`) ?? "").replace(/\D/g, "").slice(0, 6);
    if (raw) out[k] = Number(raw);
  }
  return out;
}

/** Planes → Gratis: todos los topes y protecciones, editables. */
export function GratisFields({ cfg, used, field }: { cfg: GratisCfg | null; used: number; field: string }) {
  if (!cfg) return <p className="muted text-sm">El plan Gratis todavía no está activado en la base.</p>;
  const nums = (list: [NumKey, string, string][]) => (
    <div className="grid grid-cols-2 gap-2">
      {list.map(([k, label, hint]) => (
        <label key={k} className="flex flex-col justify-end gap-1 text-sm">
          <span className="muted">{label}</span>
          <input name={`g_${k}`} type="number" inputMode="numeric" min={0} required defaultValue={cfg[k]} className={field} />
          <small className="muted min-h-4 text-[11.5px] leading-tight">{hint}</small>
        </label>
      ))}
    </div>
  );
  return (
    <div className="space-y-4">
      <label className="flex items-start gap-2.5 rounded-xl border border-[var(--hair)] bg-[var(--s1)] p-2.5 text-sm">
        <input type="checkbox" name="g_on" defaultChecked={cfg.on} className="mt-0.5 h-5 w-5 accent-[var(--pk)]" />
        <span>
          <b className="block font-semibold">Aceptar tiendas Gratis nuevas</b>
          <small className="muted">Prendido: al terminar la prueba, la tienda pasa a Gratis. Apagado: se pausa, como antes. Las que ya están en Gratis siguen igual.</small>
        </span>
      </label>
      <div className="grid gap-2 sm:grid-cols-[180px_1fr]">
        <label className="space-y-1 text-sm">
          <span className="muted">Nombre del plan</span>
          <input name="g_label" maxLength={30} defaultValue={cfg.label} className={field} />
        </label>
        <label className="space-y-1 text-sm">
          <span className="muted">Texto corto (página de ventas)</span>
          <input name="g_hint" maxLength={110} defaultValue={cfg.hint} className={field} />
        </label>
      </div>
      <fieldset className="space-y-2">
        <legend className="eyebrow mb-2">Qué puede usar cada tienda</legend>
        {nums(LIMITS)}
        <small className="muted block">Si bajás un tope, no se borra nada: las tiendas que ya lo pasan no pueden sumar más.</small>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="eyebrow mb-2">Protección de las demás tiendas</legend>
        {nums(GUARD)}
        <small className="muted block">
          Hoy hay <b className="text-[var(--ink)]">{used}</b> de {cfg.max_shops} tiendas Gratis abiertas.
        </small>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="eyebrow mb-2">Tiendas sin uso (días seguidos)</legend>
        {nums(DAYS)}
        <small className="muted block">Cuenta como uso un turno, un pedido o que entren a su panel. Se siguen desde Seguimiento → «Sin uso».</small>
      </fieldset>
    </div>
  );
}

const SITE = "https://mats-multi.multimats.workers.dev";

/** Menú de mensajes listos para mandar por WhatsApp a una tienda sin uso. */
function messages(r: GratisRow, cfg: GratisCfg): [string, string, string][] {
  const panel = `${SITE}/${r.slug}/admin`;
  const paused = r.status !== "active";
  const out: [string, string, string][] = [
    ["🤝", "Ofrecer ayuda", `¡Hola! Te escribo de Multi Mats por tu tienda ${r.name}. Vimos que hace unos días que no la usás. ¿Te trabaste con algo? Si querés, te ayudo a dejarla lista para recibir turnos.\n\nTu panel:\n${panel}`],
  ];
  if (paused)
    out.push(
      ["🔓", "Invitar a reabrirla", `¡Hola! Tu tienda ${r.name} quedó en pausa por falta de uso, pero no se borró nada: tus servicios y tus turnos siguen guardados. Para reabrirla, entrá a tu panel y tocá «Reabrir mi tienda»:\n${panel}`],
      ["🗑️", "Avisar que se va a eliminar", `¡Hola! Tu tienda ${r.name} lleva ${r.days} días sin uso y está por eliminarse para dejarle el lugar a otro negocio. Si querés conservarla, entrá a tu panel y reabrila, o respondeme este mensaje:\n${panel}`],
    );
  else
    out.push(
      ["🌙", "Avisar que está sin uso", `¡Hola! Tu tienda ${r.name} en Multi Mats lleva ${r.days} días sin uso. Con entrar a tu panel o recibir un turno sigue abierta como siempre:\n${panel}`],
      ["⏳", "Último aviso antes de la pausa", `¡Hola! Tu tienda ${r.name} se va a pausar por falta de uso al cumplir ${cfg.d3} días. No se borra nada, y para evitarlo alcanza con entrar a tu panel:\n${panel}`],
    );
  out.push(["⭐", "Ofrecer un plan", `¡Hola! ¿Cómo va ${r.name}? Si querés más turnos, Mercado Pago automático o sumar profesionales, puedo ayudarte a elegir el plan que mejor te queda. Los ves acá:\n${panel}/cuenta#plan`]);
  return out;
}

/** Aviso en «Tiendas» cuando hay tiendas Gratis sin uso. */
export async function IdleCard({ supabase }: { supabase: Sb }) {
  const [{ data }, { data: cfg }] = await Promise.all([supabase.rpc("gratis_rows"), supabase.rpc("gratis_offer")]);
  const n = (data ?? []).filter((r) => cfg && r.days >= cfg.d1).length;
  if (!n) return null;
  return (
    <Link href="/plataforma?s=seguimiento#sin-uso" className="card flex items-center gap-3 border-amber-300/45 p-3">
      <span className="text-2xl">🌙</span>
      <span className="min-w-0 flex-1 text-sm">
        <b className="block">Tiendas sin uso</b>
        <span className="muted">{n === 1 ? "Hay 1 tienda Gratis que nadie está usando" : `Hay ${n} tiendas Gratis que nadie está usando`}</span>
      </span>
      <span className="text-[var(--pk)]">→</span>
    </Link>
  );
}

const day = (iso: string) => new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: "America/Argentina/Buenos_Aires" });

/** Seguimiento → plan Gratis: cuánto ocupa y qué tiendas no se usan, con el mensaje listo y el paso siguiente. */
export async function SinUso({ supabase, cfg }: { supabase: Sb; cfg: GratisCfg | null }) {
  if (!cfg) return null;
  const { data, error } = await supabase.rpc("gratis_rows");
  if (error) return <p className="card p-3 text-sm text-red-300">No se pudo cargar el plan Gratis: {error.message}</p>;
  const rows = data ?? [];
  return <SinUsoView rows={rows} cfg={cfg} />;
}

export function SinUsoView({ rows, cfg }: { rows: GratisRow[]; cfg: GratisCfg }) {
  const open = rows.filter((r) => r.status === "active").length;
  const mails = rows.reduce((n, r) => n + r.mails, 0);
  const idle = rows.filter((r) => r.days >= cfg.d1).sort((a, b) => b.days - a.days);
  const stat = (n: string, t: string) => (
    <span className="rounded-xl border border-[var(--hair)] bg-[var(--s1)] p-2.5 text-center">
      <b className="block text-[17px]">{n}</b>
      <small className="muted text-[11.5px]">{t}</small>
    </span>
  );
  return (
    <section id="sin-uso" className="scroll-mt-4 space-y-3">
      <h2 className="title-grad text-3xl">Plan {cfg.label}</h2>
      <div className="grid grid-cols-3 gap-2">
        {stat(`${open} / ${cfg.max_shops}`, "tiendas abiertas")}
        {stat(String(mails), "mails este mes")}
        {stat(String(idle.length), "sin uso")}
      </div>
      <p className="muted text-sm">
        Las tiendas que nadie usa reciben un mail a los {cfg.d1} y a los {cfg.d2} días, y a los {cfg.d3} se pausan solas. No se borra nada sin que lo confirmes.
      </p>
      {idle.length === 0 && <p className="card p-4 text-sm">No hay tiendas sin uso.</p>}
      <ul className="space-y-2.5">
        {idle.map((r) => {
          const paused = r.status !== "active";
          const del = paused && r.days >= cfg.d4;
          const [tone, tag] = del ? ["border-red-400/50 text-red-300", "Lista para eliminar"] : paused ? ["border-[var(--hair2)] text-[var(--soft)]", "Pausada"] : r.days >= cfg.d2 ? ["border-amber-300/50 text-amber-200", "Por pausarse"] : ["border-[var(--gold-line)] text-[var(--pk)]", "Sin uso"];
          return (
            <li key={r.id} className="card space-y-2.5 p-3.5 text-sm">
              <div className="flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <b className="block truncate text-[15px]">{r.name}</b>
                  <span className="muted block truncate text-xs">
                    /{r.slug} · {r.email ?? "sin email"}
                  </span>
                </span>
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11.5px] font-semibold ${tone}`}>{tag}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11.5px]">
                <span className="chip !h-7">🌙 {r.days} días sin uso</span>
                <span className="chip !h-7">{r.items} servicios</span>
                {r.s1 && <span className="chip !h-7">1.er mail: {day(r.s1)}</span>}
                {r.s2 && <span className="chip !h-7">2.º mail: {day(r.s2)}</span>}
                {r.idle_at && paused && <span className="chip !h-7">⏸️ {day(r.idle_at)}</span>}
              </div>
              <div className="flex flex-wrap items-start gap-2 border-t border-[var(--hair)] pt-2.5">
                {r.phone ? (
                  <details className="group min-w-0 flex-1 basis-full [&_summary::-webkit-details-marker]:hidden">
                    <summary className="btn btn-primary !min-h-11 w-full cursor-pointer list-none text-[14px]">
                      💬 Avisar por WhatsApp <span className="transition group-open:rotate-180">⌄</span>
                    </summary>
                    <div className="mt-2 overflow-hidden rounded-xl border border-[var(--hair)] bg-[var(--s1)]">
                      {messages(r, cfg).map(([icon, title, text]) => (
                        <a key={title} href={waLink(r.phone!, text)} target="_blank" rel="noopener" className="flex items-center gap-3 border-b border-[var(--hair)] p-3 last:border-0">
                          <span className="text-lg">{icon}</span>
                          <span className="min-w-0 flex-1">
                            <b className="block text-[13.5px]">{title}</b>
                            <small className="muted line-clamp-2 text-[12px] leading-snug">{text.split("\n")[0]}</small>
                          </span>
                          <span className="text-[var(--pk)]">→</span>
                        </a>
                      ))}
                    </div>
                  </details>
                ) : (
                  <span className="muted basis-full text-xs">Sin teléfono: solo le llega el mail.</span>
                )}
                <Link href={`/plataforma?t=${r.id}#t-${r.id}`} className={`text-[12.5px] font-semibold ${del ? "text-red-300" : "text-[var(--pk)]"}`}>
                  {del ? "Eliminar tienda →" : "Ver tienda →"}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
