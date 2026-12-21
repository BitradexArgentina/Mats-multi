import Link from "next/link";
import { nowMs } from "@/lib/slots";
import type { createClient } from "@/lib/supabase/server";
import type { Booking } from "@/types/db";

type Sb = Awaited<ReturnType<typeof createClient>>;

/**
 * Inicio: recordatorios automáticos por email (24 h antes). Muestra los últimos avisos con su estado:
 * enviado, confirmado (tocó «Confirmo que voy»), reprogramado o cancelado.
 */
export async function RemindersCard({ slug, businessId, tz, supabase }: { slug: string; businessId: string; tz: string; supabase: Sb }) {
  const now = nowMs();
  // Últimos 7 días de avisos enviados (select * por si la columna nueva todavía no existe en la base).
  const { data } = await supabase
    .from("bookings")
    .select("*")
    .eq("business_id", businessId)
    .not("reminded_at", "is", null)
    .gte("reminded_at", new Date(now - 7 * 864e5).toISOString())
    .order("reminded_at", { ascending: false })
    .limit(40);
  const rows = (data ?? []) as Booking[];
  const day = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, dateStyle: "short" }).format(new Date(iso));
  const today = day(new Date(now).toISOString());
  const yest = day(new Date(now - 864e5).toISOString());
  const when = (iso: string) => {
    const d = day(iso);
    const h = new Intl.DateTimeFormat("es-AR", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
    return d === today ? `hoy ${h}` : d === yest ? `ayer ${h}` : new Intl.DateTimeFormat("es-AR", { timeZone: tz, day: "numeric", month: "short" }).format(new Date(iso));
  };
  const who = (n?: string) => {
    const p = String(n ?? "").trim().split(/\s+/);
    return p[0] ? `${p[0]}${p[1] ? ` ${p[1][0]}.` : ""}` : "Cliente";
  };
  const items = rows.map((b) => {
    if (b.status === "cancelado") return { k: "x", label: "Canceló", at: b.reminded_at!, b };
    if (b.client_ok_at) return { k: "ok", label: "Confirmado", at: b.client_ok_at, b };
    if ((b.moves ?? 0) > 0) return { k: "mv", label: "Reprogramado", at: b.reminded_at!, b };
    return { k: "sent", label: "Enviado", at: b.reminded_at!, b };
  });
  const sent = rows.length;
  const ok = rows.filter((b) => b.client_ok_at).length;
  const tone: Record<string, string> = { ok: "text-emerald-300", sent: "text-[var(--soft)]", mv: "text-violet-300", x: "text-red-300" };
  const mark: Record<string, string> = { ok: "✓", sent: "✓", mv: "↻", x: "✕" };
  return (
    <details className="card group overflow-hidden [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
        <span className="text-[18px]">✉️</span>
        <b className="font-head min-w-0 flex-1 text-[16px] font-bold">Recordatorios automáticos</b>
        {sent > 0 && (
          <span className="shrink-0 rounded-full border border-[var(--hair)] px-2.5 py-0.5 text-[12px]">
            <b className="brand">{Math.round((ok / sent) * 100)}%</b> <span className="muted">confirman</span>
          </span>
        )}
        <span className="muted text-lg transition group-open:rotate-180">⌄</span>
      </summary>
      <div className="space-y-3 border-t border-[var(--hair)] p-4">
      <p className="muted text-[12.5px] leading-snug">Cada cliente que deja su email recibe un aviso 24 h antes y confirma con un toque.</p>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--hair2)] p-3 text-[13px] text-[var(--soft)]">
          Todavía no salió ningún recordatorio. Sale solo, un día antes de cada turno reservado.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--hair)] rounded-xl border border-[var(--hair)]">
          {items.slice(0, 6).map((it) => (
            <li key={it.b.id} className="flex items-center gap-2.5 px-3 py-2 text-[13px]">
              <b className={`w-[118px] shrink-0 ${tone[it.k]}`}>
                {mark[it.k]} {it.label}
              </b>
              <span className="min-w-0 flex-1 truncate">{who(it.b.customer?.n)}</span>
              <span className="muted shrink-0 text-[12px]">{when(it.at)}</span>
            </li>
          ))}
        </ul>
      )}
      <Link href={`/${slug}/admin/agenda`} className="inline-block text-[12.5px] font-semibold text-[var(--pk)]">
        Ver la agenda →
      </Link>
      </div>
    </details>
  );
}
