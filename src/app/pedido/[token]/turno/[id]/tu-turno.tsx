"use client";

// «Tu turno»: misma pantalla y mismos pasos que Luciana Moyano Studio
// (ver, cambiar día u horario, cancelar con aviso, y pantallas de «Turno cancelado» / «¡Turno cambiado!»).
import Link from "@/components/link";
import { useEffect, useMemo, useState } from "react";
import { IconArrow, IconCal, IconCheck, IconHourglass, IconPin, IconStore, IconWhatsApp } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";
import { dayKey, dayParts, freeSlots, hm, longDay, visibleDays, whenLabel, zonedMs, type Busy } from "@/lib/slots";
import type { BookingConfig, StaffHours } from "@/types/db";
import { TurnoCard, type CardData } from "@/components/turno-card";
import { waPhone } from "@/lib/whatsapp";

export type SelfCfg = { on: boolean; h: number; mv: boolean; cx: boolean; mx: number; txt: string };
type B = { id: string; service: string; s: string; e: string; status: string; staff: string | null; pro: string | null; moves: number };
type Props = {
  token: string;
  slug: string;
  bizName: string;
  tz: string;
  address?: string;
  whatsapp?: string;
  config: BookingConfig;
  self: SelfCfg;
  booking: B;
  hours: StaffHours | null;
  now: number;
  card: Omit<CardData, "handle">;
  socials: { ig?: string; fb?: string; tk?: string };
};

const X = (p: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={p.size ?? 22} height={p.size ?? 22} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
const Back = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
);

const PILL: Record<string, [string, string]> = {
  pendiente: ["border-amber-400/50 bg-amber-400/10 text-amber-200", "Pendiente de confirmación"],
  reservado: ["border-emerald-400/50 bg-emerald-400/10 text-emerald-200", "Reservado"],
  cancelado: ["border-red-400/50 bg-red-500/10 text-red-200", "Cancelado"],
  vencido: ["border-red-400/50 bg-red-500/10 text-red-200", "Vencido"],
  completado: ["border-emerald-400/50 bg-emerald-400/10 text-emerald-200", "Realizado"],
};

function Pill({ st, text }: { st: string; text?: string }) {
  const [cls, label] = PILL[st] ?? PILL.pendiente;
  const ok = st === "reservado" || st === "completado";
  const no = st === "cancelado" || st === "vencido";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13.5px] font-semibold ${cls}`}>
      {ok ? <IconCheck size={16} /> : no ? <X size={16} /> : <IconHourglass size={16} />}
      {text ?? label}
    </span>
  );
}

function Btn({ kind, icon, children, onClick, href }: { kind: "p" | "x" | "red" | "o"; icon: React.ReactNode; children: React.ReactNode; onClick?: () => void; href?: string }) {
  const cls =
    kind === "p"
      ? "border-transparent [background:var(--metal)] text-[#17130b]"
      : kind === "red"
        ? "border-transparent bg-gradient-to-br from-red-700 to-red-500 text-white"
        : kind === "x"
          ? "border-red-400/50 text-red-200"
          : "border-[var(--gold-line)] text-[var(--ink)]";
  const inner = (
    <>
      <span className="shrink-0">{icon}</span>
      <span className="flex-1 text-left">{children}</span>
      {kind !== "x" && kind !== "red" && <IconArrow size={20} />}
    </>
  );
  const c = `flex min-h-[58px] w-full items-center gap-3 rounded-2xl border px-4 text-[16px] font-semibold transition active:scale-[.99] ${cls}`;
  return href ? (
    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener" className={c}>
      {inner}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={c}>
      {inner}
    </button>
  );
}

const ERR: Record<string, string> = {
  FUERA_DE_PLAZO: "Ya pasó el plazo para hacer cambios online. Escribinos por WhatsApp.",
  MAXIMO_CAMBIOS: "Ya usaste los cambios permitidos. Para otro cambio, comunicate con el studio.",
  TURNO_NO_DISPONIBLE: "Ese horario no está disponible. Elegí otro.",
  TURNO_OCUPADO: "Ese horario se acaba de ocupar. Elegí otro.",
  CAMBIOS_DESACTIVADOS: "Este local no permite cambios online. Escribinos por WhatsApp.",
  TURNO_NO_MODIFICABLE: "Este turno ya no se puede modificar.",
};
const errText = (m: string) => ERR[Object.keys(ERR).find((k) => m.includes(k)) ?? ""] ?? "No se pudo hacer el cambio. Escribinos por WhatsApp.";

export function TuTurno(p: Props) {
  const [view, setView] = useState<"main" | "move" | "cancel" | "cancelled" | "moved">("main");
  const [b, setB] = useState(p.booking);
  const [msg, setMsg] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const dur = Math.round((Date.parse(b.e) - Date.parse(b.s)) / 60000);
  const when = whenLabel(b.s, dur, p.tz);
  const wa = (t: string) => (p.whatsapp ? `https://wa.me/${waPhone(p.whatsapp)}?text=${encodeURIComponent(t)}` : undefined);
  const active = b.status === "pendiente" || b.status === "reservado";
  const lim = Date.parse(b.s) - p.self.h * 36e5;
  const ok = active && p.self.on && p.now <= lim;
  const limKey = dayKey(lim, p.tz);
  const limLabel = `${longDay(limKey)} · ${hm(Math.round((lim - zonedMs(limKey, 0, p.tz)) / 60000))} h`;
  const left = p.self.mx > 0 ? p.self.mx - b.moves : 99;
  const acc = p.self.mv && p.self.cx ? "cambiarlo o cancelarlo" : p.self.mv ? "cambiarlo" : "cancelarlo";

  const head = (t: string) => (
    <h1 className="title-grad pt-1 text-center text-[34px] leading-tight">{t}</h1>
  );
  const card = (extra?: React.ReactNode) => (
    <section className="card space-y-3 !rounded-3xl p-4">
      <div className="flex items-start gap-3">
        <span className="ibox h-12 w-12 shrink-0">
          <IconCal size={24} />
        </span>
        <span className="min-w-0">
          <b className="font-head block text-[18px] font-semibold leading-tight">{b.service}</b>
          <small className="block text-[14px] text-[var(--soft)]">{when}</small>
          {b.pro && <small className="block text-[14px] text-[var(--soft)]">👤 con {b.pro}</small>}
        </span>
      </div>
      {p.address && (
        <>
          <i className="block h-px bg-[var(--hair)]" />
          <div className="flex items-center gap-3">
            <span className="ibox h-12 w-12 shrink-0">
              <IconPin size={24} />
            </span>
            <small className="text-[14px] text-[var(--soft)]">{p.address}</small>
          </div>
        </>
      )}
      {extra && (
        <>
          <i className="block h-px bg-[var(--hair)]" />
          <div className="flex flex-wrap gap-2">{extra}</div>
        </>
      )}
    </section>
  );
  const line = (icon: React.ReactNode, children: React.ReactNode, warn = false) => (
    <div className={`flex items-center gap-3.5 px-1.5 text-[15.5px] leading-snug ${warn ? "text-amber-100" : "text-[var(--soft)]"}`}>
      <span className={`shrink-0 ${warn ? "text-amber-300" : "text-[var(--ink)]"}`}>{icon}</span>
      <span>{children}</span>
    </div>
  );
  const studio = <Btn kind="o" icon={<IconStore size={22} />} href={`/${p.slug}`}>Ver la página del Studio</Btn>;

  async function send(start: string | null) {
    setSending(true);
    setMsg(null);
    const { error } = await createClient().rpc("bk_client_change", { p_token: p.token, p_booking: b.id, p_start: start });
    setSending(false);
    if (error) {
      setMsg(errText(error.message));
      return false;
    }
    return true;
  }

  if (view === "cancel")
    return (
      <div className="space-y-5">
        {head("¿Cancelar tu turno?")}
        {card()}
        {p.self.txt && line(<IconHourglass size={22} />, p.self.txt, true)}
        {msg && <p className="text-center text-sm text-red-300">{msg}</p>}
        <div className="space-y-3">
          <Btn
            kind="red"
            icon={<X />}
            onClick={async () => {
              if (sending) return;
              if (await send(null)) {
                setB({ ...b, status: "cancelado" });
                setView("cancelled");
              }
            }}
          >
            {sending ? "Cancelando…" : "Sí, cancelar turno"}
          </Btn>
          <Btn kind="o" icon={<Back />} onClick={() => setView("main")}>
            No, volver a mi turno
          </Btn>
        </div>
      </div>
    );

  if (view === "cancelled")
    return (
      <div className="space-y-5">
        {head("Turno cancelado")}
        {card(<Pill st="cancelado" />)}
        {line(<IconCheck size={22} />, "Le avisamos al studio. Cuando quieras, podés reservar otro turno.")}
        <div className="space-y-3">
          <Btn kind="p" icon={<IconCal size={22} />} href={`/${p.slug}`}>
            Reservar otro turno
          </Btn>
          {wa(`¡Hola! Cancelé mi turno de ${b.service} (${when}).`) && (
            <Btn kind="o" icon={<IconWhatsApp size={24} />} href={wa(`¡Hola! Cancelé mi turno de ${b.service} (${when}).`)}>
              Avisar por WhatsApp
            </Btn>
          )}
        </div>
      </div>
    );

  if (view === "moved")
    return (
      <div className="space-y-5">
        {head("¡Turno cambiado!")}
        {card(<Pill st="reservado" text="Nuevo horario" />)}
        {line(<IconCheck size={22} />, "Le avisamos al studio. Tu seña o pago sigue valiendo para el nuevo horario.")}
        <div className="space-y-3">
          {wa(`¡Hola! Cambié mi turno de ${b.service} para el ${when}.`) && (
            <Btn kind="o" icon={<IconWhatsApp size={24} />} href={wa(`¡Hola! Cambié mi turno de ${b.service} para el ${when}.`)}>
              Avisar por WhatsApp
            </Btn>
          )}
          {studio}
        </div>
      </div>
    );

  if (view === "move")
    return (
      <MovePicker
        {...p}
        booking={b}
        duration={dur}
        sending={sending}
        msg={msg}
        onExit={() => {
          setMsg(null);
          setView("main");
        }}
        onPick={async (iso) => {
          if (await send(iso)) {
            setB({ ...b, s: iso, e: new Date(Date.parse(iso) + dur * 60000).toISOString(), moves: b.moves + 1 });
            setView("moved");
            return true;
          }
          return false;
        }}
      />
    );

  return (
    <div className="space-y-5">
      {head("Tu turno")}
      {(b.status === "reservado" || b.status === "completado") && <TurnoCard data={{ ...p.card, service: b.service }} socials={p.socials} />}
      {card(
        <>
          <Pill st={b.status} />
          {b.moves > 0 && <span className="inline-flex items-center rounded-full border border-amber-400/40 px-3 py-1.5 text-[13px] text-amber-200">🔁 Cambiado</span>}
        </>,
      )}
      {active &&
        p.self.on &&
        (ok
          ? line(
              <IconCal size={24} />,
              <>
                Podés {left <= 0 ? "cancelarlo" : acc} hasta el
                <br />
                <b className="text-[var(--ink)]">{limLabel}</b>
              </>,
            )
          : line(<IconHourglass size={22} />, `Ya pasó el plazo para hacer cambios online (${p.self.h} h antes). Escribinos por WhatsApp.`, true))}
      {ok && p.self.mv && left <= 0 &&
        line(
          <IconHourglass size={22} />,
          <>
            <b>{p.self.mx === 1 ? "Ya cambiaste este turno una vez." : `Ya cambiaste este turno ${p.self.mx} veces, que es el máximo permitido.`}</b>
            <br />
            Si necesitás otro cambio, comunicate con el studio.
          </>,
          true,
        )}
      {ok && p.self.mv && left > 0 && left < 99 && line(<IconCal size={22} />, <>{left === 1 ? <>Te queda <b>1 cambio</b> de día u horario.</> : <>Te quedan <b>{left} cambios</b> de día u horario.</>}</>)}
      {msg && <p className="text-center text-sm text-red-300">{msg}</p>}
      <div className="space-y-3">
        {ok && p.self.mv && left > 0 && (
          <Btn kind="p" icon={<IconCal size={22} />} onClick={() => setView("move")}>
            Cambiar día u horario
          </Btn>
        )}
        {ok && p.self.mv && left <= 0 && wa(`¡Hola! Ya cambié mi turno de ${b.service} (${when}) y necesito cambiarlo de nuevo. ¿Me ayudás?`) && (
          <Btn kind="p" icon={<IconWhatsApp size={24} />} href={wa(`¡Hola! Ya cambié mi turno de ${b.service} (${when}) y necesito cambiarlo de nuevo. ¿Me ayudás?`)}>
            Consultar con el studio
          </Btn>
        )}
        {ok && p.self.cx && (
          <Btn kind="x" icon={<X />} onClick={() => setView("cancel")}>
            Cancelar turno
          </Btn>
        )}
        {!(ok && p.self.mv && left <= 0) && wa(`¡Hola! Tengo una consulta sobre mi turno de ${b.service} (${when}).`) && (
          <Btn kind="o" icon={<IconWhatsApp size={24} />} href={wa(`¡Hola! Tengo una consulta sobre mi turno de ${b.service} (${when}).`)}>
            Escribir al Studio
          </Btn>
        )}
        {studio}
      </div>
    </div>
  );
}

/** Elegir el nuevo día y horario (mismo turnero de la tienda, con el aviso «Estás cambiando tu turno»). */
function MovePicker(p: Props & { booking: B; duration: number; sending: boolean; msg: string | null; onExit: () => void; onPick: (iso: string) => Promise<boolean> }) {
  const [busy, setBusy] = useState<Busy[] | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const b = p.booking;

  useEffect(() => {
    if (busy) return;
    let alive = true;
    const own = { s: Date.parse(b.s), e: Date.parse(b.e) };
    const to = new Date(Date.now() + (Number(p.config.ahead ?? 30) + 2) * 864e5).toISOString();
    createClient()
      .rpc("bk_busy", { p_slug: p.slug, p_from: new Date().toISOString(), p_to: to })
      .then(({ data }) => {
        if (!alive) return;
        setBusy(
          (data ?? [])
            .map((x) => ({ s: Date.parse(x.s), e: Date.parse(x.e), staff: x.staff_id }))
            .filter((x) => !(x.s === own.s && x.e === own.e && x.staff === b.staff)),
        );
      });
    return () => {
      alive = false;
    };
  }, [busy, b, p.slug, p.config.ahead]);

  const days = useMemo(
    () => (busy ? visibleDays(p.config, p.tz).map((k) => ({ k, n: freeSlots({ config: p.config, tz: p.tz, key: k, duration: p.duration, busy, staff: b.staff, hours: p.hours }).length })) : []),
    [busy, p.config, p.tz, p.duration, b.staff, p.hours],
  );
  const current = day && days.some((d) => d.k === day && d.n) ? day : (days.find((d) => d.n)?.k ?? null);
  const slots = current && busy ? freeSlots({ config: p.config, tz: p.tz, key: current, duration: p.duration, busy, staff: b.staff, hours: p.hours }) : [];
  const chosen = slot != null && slots.includes(slot) ? slot : null;

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-2xl border border-amber-400/40 bg-amber-400/[.07] p-3 text-[14px]">
        <span>
          🔁 Estás cambiando tu turno de <b>{b.service}</b>. Elegí el nuevo día y horario.
        </span>
        <button type="button" onClick={p.onExit} className="ml-auto shrink-0 rounded-full border border-[var(--hair2)] px-3 py-1 text-[12.5px]">
          Salir
        </button>
      </div>
      <section className="card space-y-3 p-3">
        <p className="font-head flex items-center gap-2 text-[16px] font-semibold">
          <IconCal size={20} /> Elegí el día
        </p>
        {!busy ? (
          <p className="muted text-sm">Buscando horarios disponibles…</p>
        ) : !days.some((d) => d.n) ? (
          <p className="muted text-sm">No hay horarios libres en los próximos días.</p>
        ) : (
          <>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-0.5 pb-1.5 pt-0.5">
              {days.map((d) => {
                const x = dayParts(d.k);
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
                    <small>{x.dow}</small>
                    <b className="text-[22px] font-semibold leading-none">{x.day}</b>
                    <small>{x.month}</small>
                  </button>
                );
              })}
            </div>
            {current && <p className="text-sm font-semibold">{longDay(current)}</p>}
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
              {slots.map((m) => (
                <button key={m} onClick={() => setSlot(m)} className={`slot ${m === chosen ? "on" : ""}`}>
                  {hm(m)}
                </button>
              ))}
            </div>
          </>
        )}
      </section>
      {p.msg && <p className="text-center text-sm text-red-300">{p.msg}</p>}
      <button
        disabled={chosen == null || !current || p.sending}
        onClick={async () => {
          if (!current || chosen == null) return;
          const okk = await p.onPick(new Date(zonedMs(current, chosen, p.tz)).toISOString());
          if (!okk) {
            setBusy(null);
            setSlot(null);
          }
        }}
        className="btn btn-primary !min-h-14"
      >
        {p.sending ? "Guardando…" : chosen == null ? "Elegí un horario" : "Confirmar cambio de turno"}
      </button>
      <Link href={`/${p.slug}`} className="muted block text-center text-xs underline">
        Ver la página del Studio
      </Link>
    </div>
  );
}
