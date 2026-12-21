// Agenda del día en columnas, una por profesional (como las agendas de salón).
import Link from "next/link";
import { cfg, dayKey, hm, longDay, zonedMs } from "@/lib/slots";
import type { createClient } from "@/lib/supabase/server";
import { waLink } from "@/lib/whatsapp";
import { clientMsg } from "@/lib/client-msg";
import type { Booking, Business, Staff } from "@/types/db";

type Sb = Awaited<ReturnType<typeof createClient>>;

const TONE: Record<string, string> = {
  reservado: "border-emerald-400/60 bg-emerald-400/[.10]",
  pendiente: "border-amber-400/60 bg-amber-400/[.10]",
  completado: "border-sky-400/50 bg-sky-400/[.08]",
  bloqueado: "border-zinc-500/60 bg-zinc-500/[.15] text-[var(--soft)]",
};
const PX = 1.4; // alto por minuto
const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};
const navBtn = "rounded-full border border-[var(--gold-line)] px-3.5 py-1.5 text-[13px] font-semibold";

export async function DiaColumnas({ slug, biz, supabase, d, now }: { slug: string; biz: Business; supabase: Sb; d: string; now: number }) {
  const today = dayKey(now, biz.tz);
  const key = /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : today;
  const from = new Date(zonedMs(key, 0, biz.tz)).toISOString();
  const to = new Date(zonedMs(key, 24 * 60, biz.tz)).toISOString();
  const [{ data }, { data: staffRows }] = await Promise.all([
    supabase
      .from("bookings")
      .select("*")
      .eq("business_id", biz.id)
      .is("hidden_at", null)
      .lt("starts_at", to)
      .gt("ends_at", from)
      .in("status", ["pendiente", "reservado", "completado", "bloqueado"])
      .order("starts_at")
      .limit(400),
    supabase.from("staff").select("*").eq("business_id", biz.id).eq("active", true).order("sort"),
  ]);
  const all = (data ?? []) as Booking[];
  const staff = (staffRows ?? []) as Staff[];

  // Minutos locales de cada turno.
  const local = (iso: string) => {
    const ms = Date.parse(iso);
    return Math.round((ms - zonedMs(key, 0, biz.tz)) / 60000);
  };
  const [y, mo, dd] = key.split("-").map(Number);
  const dow = String(new Date(Date.UTC(y, mo - 1, dd)).getUTCDay()) as "0";
  const store = cfg(biz.booking).days;
  const dayOf = (s?: Staff) => (s?.hours?.days ? s.hours.days[dow] : store[dow]);
  const offOf = (s?: Staff) => cfg(biz.booking).off.includes(key) || !!s?.hours?.off?.includes(key);

  // Rango visible: el horario más amplio del día y los turnos que haya.
  let start = 24 * 60;
  let end = 0;
  for (const s of staff.length ? staff : [undefined]) {
    const h = dayOf(s);
    if (h?.on) {
      start = Math.min(start, toMin(h.from));
      end = Math.max(end, toMin(h.to));
    }
  }
  for (const b of all) {
    start = Math.min(start, Math.max(0, local(b.starts_at)));
    end = Math.max(end, Math.min(24 * 60, local(b.ends_at)));
  }
  if (end <= start) {
    start = 9 * 60;
    end = 19 * 60;
  }
  start = Math.floor(start / 60) * 60;
  end = Math.ceil(end / 60) * 60;
  const height = (end - start) * PX;

  const general = all.filter((b) => !b.staff_id);
  const cols: { id: string; name: string; list: Booking[]; s?: Staff }[] = [
    ...staff.map((s) => ({ id: s.id, name: s.name, list: all.filter((b) => b.staff_id === s.id), s })),
    ...(general.length || !staff.length ? [{ id: "general", name: staff.length ? "Agenda general" : biz.name, list: general }] : []),
  ];
  const hours = Array.from({ length: (end - start) / 60 + 1 }, (_, i) => start + i * 60);
  const shift = (n: number) => dayKey(zonedMs(key, 12 * 60, biz.tz) + n * 864e5, biz.tz);
  const href = (k: string) => `/${slug}/admin/agenda?s=dia&d=${k}`;
  const nowMin = key === today ? Math.round((now - zonedMs(key, 0, biz.tz)) / 60000) : -1;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Link href={href(shift(-1))} className={navBtn}>
          ←
        </Link>
        <b className="text-center text-[15px]">{key === today ? `Hoy · ${longDay(key)}` : longDay(key)}</b>
        <Link href={href(shift(1))} className={navBtn}>
          →
        </Link>
      </div>
      {key !== today && (
        <Link href={href(today)} className="muted block text-center text-xs underline">
          Volver a hoy
        </Link>
      )}
      <p className="muted text-center text-xs">
        {all.filter((b) => b.status !== "bloqueado").length} turnos · deslizá de costado para ver a todo el equipo
      </p>

      <div className="card no-scrollbar overflow-x-auto !rounded-xl p-2">
        <div className="flex min-w-max gap-2">
          {/* Horas */}
          <div className="sticky left-0 z-[3] w-11 shrink-0 bg-[var(--s1,#0d0b08)]">
            <div className="h-9" />
            <div className="relative" style={{ height }}>
              {hours.map((m) => (
                <span key={m} className="absolute right-1 -translate-y-1/2 text-[10.5px] text-[var(--soft)]" style={{ top: (m - start) * PX }}>
                  {hm(m)}
                </span>
              ))}
            </div>
          </div>
          {cols.map((c) => {
            const h = c.s ? dayOf(c.s) : store[dow];
            const off = offOf(c.s) || !h?.on;
            return (
              <div key={c.id} className="w-[150px] shrink-0">
                <div className="flex h-9 items-center justify-center truncate rounded-lg border border-[var(--gold-line)] px-2 text-[13px] font-semibold">
                  {c.name}
                </div>
                <div className="relative rounded-lg border border-[var(--hair)]" style={{ height }}>
                  {hours.map((m) => (
                    <div key={m} className="absolute inset-x-0 border-t border-[var(--hair)]" style={{ top: (m - start) * PX }} />
                  ))}
                  {/* Fuera de horario sombreado */}
                  {off ? (
                    <div className="absolute inset-0 grid place-items-center bg-black/40 text-[12px] text-[var(--soft)]">No trabaja</div>
                  ) : (
                    <>
                      <div className="absolute inset-x-0 top-0 bg-black/35" style={{ height: Math.max(0, toMin(h!.from) - start) * PX }} />
                      <div className="absolute inset-x-0 bottom-0 bg-black/35" style={{ height: Math.max(0, end - toMin(h!.to)) * PX }} />
                    </>
                  )}
                  {nowMin > start && nowMin < end && <div className="absolute inset-x-0 z-[2] border-t-2 border-red-400/80" style={{ top: (nowMin - start) * PX }} />}
                  {c.list.map((b) => {
                    const s = Math.max(start, local(b.starts_at));
                    const e = Math.min(end, local(b.ends_at));
                    const tall = (e - s) * PX;
                    return (
                      <div
                        key={b.id}
                        className={`absolute inset-x-1 z-[1] overflow-hidden rounded-md border px-1.5 py-1 text-[11px] leading-tight ${TONE[b.status] ?? ""}`}
                        style={{ top: (s - start) * PX + 1, height: Math.max(22, tall - 2) }}
                        title={`${hm(s)} ${b.service} · ${b.customer?.n ?? ""}`}
                      >
                        <b className="block truncate">
                          {hm(local(b.starts_at))} {b.status === "bloqueado" ? "Bloqueado" : (b.customer?.n ?? "")}
                        </b>
                        {tall > 34 && <span className="block truncate text-[var(--soft)]">{b.service}</span>}
                        {tall > 52 && b.customer?.te && b.status !== "bloqueado" && (
                          <a href={waLink(b.customer.te, clientMsg.hola({ first: (b.customer.n ?? "").split(" ")[0], biz: biz.name }))} target="_blank" className="mt-0.5 inline-block text-emerald-300">
                            WhatsApp
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-3 text-[11.5px] text-[var(--soft)]">
        <span>🟩 Reservado</span>
        <span>🟨 Por confirmar</span>
        <span>🟦 Realizado</span>
        <span>⬜ Bloqueado</span>
      </div>
    </div>
  );
}
