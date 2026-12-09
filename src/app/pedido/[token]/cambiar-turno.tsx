"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { IconCal, IconCheck } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";
import { dayParts, freeSlots, hm, longDay, visibleDays, zonedMs, type Busy } from "@/lib/slots";
import type { BookingConfig, StaffHours } from "@/types/db";

type Props = {
  token: string;
  slug: string;
  tz: string;
  config: BookingConfig;
  changeHours: number;
  booking: { id: string; s: string; e: string; staff: string | null; moves: number };
};

const ERRORS: Record<string, string> = {
  FUERA_DE_PLAZO: "Ya no se puede cambiar: falta muy poco para el turno. Escribile al local por WhatsApp.",
  MAXIMO_CAMBIOS: "Este turno ya se cambió 2 veces. Para otro cambio escribile al local.",
  TURNO_NO_DISPONIBLE: "Ese horario ya no está disponible. Elegí otro.",
  TURNO_OCUPADO: "Ese horario se acaba de ocupar. Elegí otro.",
  CAMBIOS_DESACTIVADOS: "Este local no permite cambios online. Escribile por WhatsApp.",
  TURNO_NO_MODIFICABLE: "Este turno ya no se puede modificar.",
};
const errText = (m: string) => ERRORS[Object.keys(ERRORS).find((k) => m.includes(k)) ?? ""] ?? "No se pudo hacer el cambio. Probá de nuevo.";

/** La clienta cambia el día/horario o cancela su turno sola (con el link de su reserva). */
export function CambiarTurno({ token, slug, tz, config, changeHours, booking }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "move" | "cancel">("idle");
  const [busy, setBusy] = useState<Busy[] | null>(null);
  const [hours, setHours] = useState<StaffHours | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const duration = Math.round((Date.parse(booking.e) - Date.parse(booking.s)) / 60000);
  const own = { s: Date.parse(booking.s), e: Date.parse(booking.e) };

  useEffect(() => {
    if (mode !== "move" || busy) return;
    let alive = true;
    const to = new Date(Date.now() + (Number(config.ahead ?? 30) + 2) * 864e5).toISOString();
    // Horario propio del profesional (si tiene).
    if (booking.staff)
      createClient()
        .from("staff")
        .select("hours")
        .eq("id", booking.staff)
        .maybeSingle()
        .then(({ data }) => alive && setHours((data?.hours as StaffHours | null) ?? null));
    createClient()
      .rpc("bk_busy", { p_slug: slug, p_from: new Date().toISOString(), p_to: to })
      .then(({ data }) => {
        if (!alive) return;
        // Su propio turno no cuenta como ocupado.
        setBusy(
          (data ?? [])
            .map((b) => ({ s: Date.parse(b.s), e: Date.parse(b.e), staff: b.staff_id }))
            .filter((b) => !(b.s === own.s && b.e === own.e && b.staff === booking.staff)),
        );
      });
    return () => {
      alive = false;
    };
  }, [mode, busy, slug, config.ahead, own.s, own.e, booking.staff]);

  const days = useMemo(() => {
    if (!busy) return [];
    return visibleDays(config, tz).map((k) => ({ k, n: freeSlots({ config, tz, key: k, duration, busy, staff: booking.staff, hours }).length }));
  }, [busy, config, tz, duration, booking.staff, hours]);
  const current = day && days.some((d) => d.k === day && d.n) ? day : (days.find((d) => d.n)?.k ?? null);
  const slots = current && busy ? freeSlots({ config, tz, key: current, duration, busy, staff: booking.staff, hours }) : [];
  const chosen = slot != null && slots.includes(slot) ? slot : null;

  async function send(start: string | null) {
    setSending(true);
    setMsg(null);
    const { error } = await createClient().rpc("bk_client_change", { p_token: token, p_booking: booking.id, p_start: start });
    setSending(false);
    if (error) {
      setMsg(errText(error.message));
      if (/OCUPADO|NO_DISPONIBLE/.test(error.message)) {
        setBusy(null);
        setSlot(null);
      }
      return;
    }
    setMode("idle");
    router.refresh();
  }

  if (mode === "idle")
    return (
      <div className="space-y-1.5 px-4 pb-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setMode("move")}
            disabled={booking.moves >= 2}
            className="btn !min-h-9 border border-[color-mix(in_srgb,var(--pk)_55%,transparent)] !text-[13px] text-[var(--pk)]"
          >
            🔄 Cambiar turno
          </button>
          <button onClick={() => setMode("cancel")} className="btn !min-h-9 border border-red-400/40 !text-[13px] text-red-300">
            Cancelar turno
          </button>
        </div>
        <p className="muted text-[11px] leading-snug">
          Podés cambiarlo o cancelarlo hasta {changeHours} h antes{booking.moves >= 2 ? " · ya usaste los 2 cambios" : ` · ${2 - booking.moves} cambio${2 - booking.moves === 1 ? "" : "s"} disponible${2 - booking.moves === 1 ? "" : "s"}`}.
        </p>
        {msg && <p className="text-sm text-red-400">{msg}</p>}
      </div>
    );

  if (mode === "cancel")
    return (
      <div className="mx-4 mb-3 space-y-2 rounded-xl border border-red-400/40 bg-red-500/5 p-3">
        <p className="text-sm">¿Seguro que querés cancelar este turno? El horario queda libre para otra persona.</p>
        {msg && <p className="text-sm text-red-400">{msg}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setMode("idle")} className="btn !min-h-9 border border-[var(--hair)] !text-[13px]">
            Volver
          </button>
          <button disabled={sending} onClick={() => send(null)} className="btn !min-h-9 bg-red-500/80 !text-[13px] text-white">
            {sending ? "Cancelando…" : "Sí, cancelar"}
          </button>
        </div>
      </div>
    );

  return (
    <div className="mx-2 mb-3 space-y-2.5 rounded-xl border border-[var(--hair)] bg-[var(--s1)] px-2.5 pb-3 pt-2.5">
      <p className="font-head flex items-center gap-2 text-[15px] font-semibold">
        <IconCal size={20} /> Elegí el nuevo día y horario
      </p>
      {!busy ? (
        <p className="muted text-sm">Buscando horarios disponibles…</p>
      ) : !days.some((d) => d.n) ? (
        <p className="muted text-sm">No hay horarios libres en los próximos días.</p>
      ) : (
        <>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-0.5 pb-1.5 pt-0.5">
            {days.map((d) => {
              const p = dayParts(d.k);
              return (
                <button
                  key={d.k}
                  disabled={!d.n}
                  onClick={() => {
                    setDay(d.k);
                    setSlot(null);
                  }}
                  className={`day ${d.k === current ? "on" : ""}`}
                >
                  <small>{p.dow}</small>
                  <b className="text-[22px] font-semibold leading-none">{p.day}</b>
                  <small>{p.month}</small>
                </button>
              );
            })}
          </div>
          {current && <p className="text-sm font-semibold">{longDay(current)}</p>}
          <div className="grid grid-cols-5 gap-1.5">
            {slots.map((m) => (
              <button
                key={m}
                onClick={() => {
                  setSlot(m);
                  setMsg(null);
                }}
                className={`slot ${m === chosen ? "on" : ""}`}
              >
                {hm(m)}
              </button>
            ))}
          </div>
        </>
      )}
      {chosen != null && current && (
        <p className="flex items-center gap-2.5 rounded-xl border border-[var(--hair)] bg-[var(--s2)] px-2.5 py-1.5 text-[13px]">
          <IconCheck size={18} className="brand" />
          <span>
            <b>{longDay(current)}</b>
            <br />
            {hm(chosen)} a {hm(chosen + duration)} h
          </span>
        </p>
      )}
      {msg && <p className="text-sm text-red-400">{msg}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => setMode("idle")} className="btn !min-h-9 border border-[var(--hair)] !text-[13px]">
          Volver
        </button>
        <button
          disabled={chosen == null || !current || sending}
          onClick={() => current && chosen != null && send(new Date(zonedMs(current, chosen, tz)).toISOString())}
          className="btn btn-primary !min-h-9 !text-[13px]"
        >
          {sending ? "Guardando…" : "Confirmar"}
        </button>
      </div>
    </div>
  );
}
