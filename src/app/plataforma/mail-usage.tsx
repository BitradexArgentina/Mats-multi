import type { createClient } from "@/lib/supabase/server";

type Sb = Awaited<ReturnType<typeof createClient>>;
const LIMIT = 300;
const NAMES: Record<string, string> = {
  recordatorio: "Recordatorios de turnos",
  comprobante: "Avisos de reserva sin comprobante",
  clave: "Recuperar clave",
  accesos: "Accesos de tiendas nuevas",
  aca_acceso: "Pagos y accesos de estudiantes",
  aca_estado: "Bajas y altas de estudiantes",
  confirmacion: "Confirmaciones de turnos",
  resena: "Pedidos de reseña",
  sin_uso: "Avisos a tiendas Gratis sin uso",
  prueba: "Mails de venta de la prueba gratis",
};

/** Cuántos mails salieron hoy del plan gratis de Brevo (300 por día para todo Multi Mats). */
export async function MailUsage({ supabase }: { supabase: Sb }) {
  const { data, error } = await supabase.rpc("mail_usage");
  if (error || !data) return null;
  const u = data as { today: number; kinds: Record<string, number>; week: { day: string; n: number }[] };
  const pct = Math.min(100, Math.round((u.today / LIMIT) * 100));
  return (
    <div className="card space-y-2 p-4">
      <div className="flex items-center justify-between gap-3">
        <span>
          <b className="block">📧 Mails de hoy</b>
          <small className="muted">Plan gratis de Brevo: {LIMIT} por día para todas las tiendas y academias.</small>
        </span>
        <b className="text-2xl">
          {u.today}
          <span className="muted text-sm font-normal"> / {LIMIT}</span>
        </b>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div className={`h-full rounded-full ${pct >= 80 ? "bg-red-400" : pct >= 60 ? "bg-amber-300" : "bg-emerald-400"}`} style={{ width: `${pct}%` }} />
      </div>
      {Object.keys(u.kinds).length > 0 && (
        <ul className="grid gap-1 text-[12.5px] text-[var(--soft)] sm:grid-cols-2">
          {Object.entries(u.kinds).map(([k, n]) => (
            <li key={k}>
              {NAMES[k] ?? k}: <b className="text-[var(--ink)]">{n}</b>
            </li>
          ))}
        </ul>
      )}
      <p className="muted text-[12px]">Accesos, claves, recordatorios y pagos salen siempre. Los mails de venta de la prueba frenan al llegar a 200 en el día y siguen al otro día. Los de las tiendas Gratis frenan antes, en el tope que pongas en Planes → Gratis.</p>
    </div>
  );
}
