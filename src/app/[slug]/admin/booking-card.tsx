"use client";

import { useState, useTransition } from "react";
import { waLink } from "@/lib/whatsapp";
import { bookingStatus, markNoshow } from "./actions";

export type BookingView = {
  id: string;
  status: string;
  statusLabel: string;
  time: string;
  end: string;
  day: string;
  dayKey: string;
  dayLabel: string;
  when: string;
  service: string;
  client: string;
  phone: string;
  pro: string;
  total: string;
  sena: string;
  pay: string;
  rest: string;
  no: string;
  /** Link «Tu turno» de la clienta (ver, cambiar o cancelar). */
  link?: string;
  /** La clienta todavía no tocó «Enviar comprobante por WhatsApp». */
  noWa?: boolean;
  /** La tienda deja que la clienta cambie o cancele su turno. */
  selfOn?: boolean;
  past: boolean;
  noshow: boolean;
  canNoshow: boolean;
  credit: string;
};

type Kind = "aceptar" | "rechazar" | "cobrar" | "confirmado" | "recordar" | "demora" | "libre" | "reprogramar" | "cancelar";

/** Colores por tipo de acción (como Luciana): verde avisa/confirma, oro cobra o demora, violeta reprograma, rojo cancela. */
const TONE = {
  green: "border-emerald-400/45 bg-emerald-400/[.07] text-emerald-200",
  gold: "border-[color-mix(in_srgb,var(--pk)_60%,transparent)] bg-[color-mix(in_srgb,var(--pk)_10%,transparent)] text-[var(--pk-l)]",
  violet: "border-violet-400/45 bg-violet-400/[.07] text-violet-200",
  red: "border-red-400/50 bg-red-500/[.07] text-red-300",
  solid: "border-transparent bg-emerald-500 text-[#06130c]",
} as const;

const STATUS_TONE: Record<string, { bar: string; pill: string }> = {
  reservado: { bar: "bg-emerald-400", pill: "bg-emerald-400 text-[#06130c]" },
  pendiente: { bar: "bg-amber-400", pill: "bg-amber-400 text-[#1a1203]" },
  completado: { bar: "bg-sky-400", pill: "bg-sky-400/20 text-sky-200" },
  cancelado: { bar: "bg-red-500", pill: "bg-red-500/20 text-red-300" },
  vencido: { bar: "bg-zinc-500", pill: "bg-zinc-500/25 text-zinc-300" },
  bloqueado: { bar: "bg-zinc-400", pill: "bg-zinc-400/20 text-zinc-200" },
};

/** Tarjeta de turno igual al panel de Luciana: hora, servicio, cliente, detalle y botones que avisan por WhatsApp. */
export function BookingCard({ b, slug, bizName }: { b: BookingView; slug: string; bizName: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const [sure, setSure] = useState<Kind | null>(null);
  const first = b.client.split(" ")[0] || "";

  // Mensaje de confirmación como Luciana: con el link «Tu turno» para verlo, cambiarlo o cancelarlo.
  const url = b.link && typeof window !== "undefined" ? `${window.location.origin}${b.link}` : "";
  const conf = url
    ? `¡Hola ${first}! 💜 Tu turno quedó confirmado. ¡Muchas gracias por elegir ${bizName} y confiar en nuestro trabajo! ✨\n\n🎟️ Tu tarjeta con el turno confirmado:\n👉 ${url}${b.selfOn ? "\n\n🔁 Si necesitás modificar o cancelar tu turno, podés hacerlo desde este mismo enlace." : ""}\n\n💜 ¡Nos encanta acompañarte y esperamos que disfrutes tu experiencia con nosotros!`
    : "";
  const MSG: Partial<Record<Kind, string>> = {
    aceptar: conf || `¡Hola ${first}! Te confirmamos tu turno de ${b.service} el ${b.when} en ${bizName}.${b.no ? ` Reserva ${b.no}.` : ""} ¡Te esperamos! ✨`,
    confirmado: conf || `¡Hola ${first}! Tu turno de ${b.service} el ${b.when} en ${bizName} está reservado ✅.${b.no ? ` Reserva ${b.no}.` : ""}`,
    rechazar: `Hola ${first}, te escribimos de ${bizName}: no pudimos confirmar tu reserva de ${b.service} del ${b.when}. Si querés, elegí otro horario y te lo confirmamos.`,
    recordar: `¡Hola ${first}! Te recordamos tu turno de ${b.service} el ${b.when} en ${bizName}. ¡Te esperamos! 💛`,
    demora: `Hola ${first}, te escribimos de ${bizName}: estamos con una demora de unos 15 minutos para tu turno de las ${b.time} h. ¡Perdón y gracias por la paciencia!`,
    libre: `¡Hola ${first}! Te escribimos de ${bizName}: ya estamos libres, si querés podés venir antes para tu turno de ${b.service}.`,
    reprogramar: `Hola ${first}, te escribimos de ${bizName} para reprogramar tu turno de ${b.service} del ${b.when}. ¿Qué día y horario te queda mejor?`,
    cancelar: `Hola ${first}, te escribimos de ${bizName}: tuvimos que cancelar tu turno de ${b.service} del ${b.when}. Escribinos y lo reprogramamos.`,
  };

  const NEXT: Partial<Record<Kind, "reservado" | "cancelado" | "completado">> = {
    aceptar: "reservado",
    rechazar: "cancelado",
    cancelar: "cancelado",
    cobrar: "completado",
  };

  function act(kind: Kind) {
    setErr("");
    // Cancelar, rechazar y cobrar piden un segundo toque para no tocarlos sin querer.
    if ((kind === "cancelar" || kind === "rechazar" || kind === "cobrar") && sure !== kind) return setSure(kind);
    setSure(null);
    const text = MSG[kind];
    const href = b.phone && text ? waLink(b.phone, text) : "";
    const next = NEXT[kind];
    if (!next) {
      if (href) window.open(href, "_blank", "noopener");
      return;
    }
    // La pestaña de WhatsApp se abre en el mismo toque (si no, el celular la bloquea) y recién
    // se carga el mensaje cuando la base confirmó el cambio; si falla, se cierra.
    const win = href ? window.open("", "_blank") : null;
    start(async () => {
      const r = await bookingStatus(slug, b.id, next);
      if (!r.ok) {
        win?.close();
        setErr(r.error ?? "Error");
        return;
      }
      if (win) {
        win.opener = null;
        win.location.href = href;
      }
    });
  }

  const tone = STATUS_TONE[b.status] ?? STATUS_TONE.vencido;
  const btn = (k: Kind, t: keyof typeof TONE, label: string, wide = false) => (
    <button
      key={k}
      type="button"
      disabled={pending || (!b.phone && !NEXT[k])}
      onClick={() => act(k)}
      className={`flex min-h-10 items-center justify-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition hover:brightness-125 disabled:opacity-40 ${TONE[t]} ${wide ? "w-full" : ""}`}
    >
      {sure === k ? "Tocá de nuevo para confirmar" : label}
    </button>
  );

  const isPending = b.status === "pendiente";
  const isBooked = b.status === "reservado";
  const live = (isPending || isBooked) && !b.past;
  const rows: [string, string, string, boolean?][] = [
    ["👩", "Profesional", b.pro],
    ["💰", "Total del servicio", b.total],
    ["💵", "Seña", b.sena],
    ["🎟️", "Descuento", b.credit],
    ["💳", "Medio de pago", b.pay],
    ["⏳", "Resta cobrar", b.rest, true],
    ["🧾", "N.º de reserva", b.no],
  ];

  return (
    <article className="card relative overflow-hidden !rounded-2xl p-4 pl-5">
      <span aria-hidden className={`absolute inset-y-0 left-0 w-1.5 ${tone.bar}`} />
      <div className="flex items-start gap-3">
        <div className="min-w-[58px]">
          <b className="block text-[22px] font-bold leading-none tracking-tight">{b.time}</b>
          <span className="muted text-[12px]">{b.end}</span>
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <b className="text-[15.5px] leading-snug">{b.service}</b>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${b.noshow ? "bg-red-500 text-white" : tone.pill}`}>
              {b.noshow ? "No vino" : b.statusLabel}
            </span>
          </div>
          {b.client && <span className="block text-[14px] text-[var(--soft)]">{b.client}</span>}
          {b.noWa && <span className="block rounded-lg border border-amber-400/40 bg-amber-400/[.08] px-2.5 py-1 text-[12.5px] text-amber-200">⏳ Todavía no envió el comprobante por WhatsApp</span>}
          {b.phone && (
            <a
              href={`tel:${b.phone}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-400/[.08] px-3 py-1 text-[13px] font-semibold text-emerald-200"
            >
              📱 {b.phone}
            </a>
          )}
        </div>
      </div>

      {b.status !== "bloqueado" && (
        <dl className="mt-3 space-y-1.5 rounded-xl border border-[var(--hair2)] bg-black/40 p-3 text-[13.5px]">
          {rows
            .filter(([, , v]) => v)
            .map(([icon, label, value, accent]) => (
              <div key={label} className="flex items-center justify-between gap-3">
                <dt className="muted">
                  {icon} {label}
                </dt>
                <dd className={`text-right font-semibold ${accent ? "text-amber-300" : ""}`}>{value}</dd>
              </div>
            ))}
        </dl>
      )}

      {err && <p className="mt-2 text-sm text-red-300">{err}</p>}

      {live && (
        <div className="mt-3 flex flex-wrap gap-2">
          {isPending && btn("aceptar", "solid", "✅ Aceptar y avisar al cliente", true)}
          {isBooked && b.rest && btn("cobrar", "gold", `💵 Cobrar resto ${b.rest}`)}
          {isBooked && btn("confirmado", "green", "✅ Turno reservado")}
          {btn("recordar", "green", "🔔 Recordatorio")}
          {isBooked && btn("demora", "gold", "⏳ Demora 15 min")}
          {isBooked && btn("libre", "green", "🟢 Estoy libre")}
          {btn("reprogramar", "violet", "🔄 Reprogramar")}
          {isPending ? btn("rechazar", "red", "Rechazar") : btn("cancelar", "red", "Cancelar")}
        </div>
      )}
      {(b.canNoshow || (isBooked && b.past)) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {isBooked && b.past && !b.noshow && btn("cobrar", "gold", "💵 Marcar como cobrado")}
          {b.canNoshow && (
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await markNoshow(slug, b.id, !b.noshow);
                  if (!r.ok) setErr(r.error ?? "Error");
                })
              }
              className={`flex min-h-10 items-center justify-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition hover:brightness-125 disabled:opacity-40 ${b.noshow ? TONE.gold : TONE.red}`}
            >
              {b.noshow ? "↩️ Sí vino (deshacer)" : "🚫 No vino"}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

/** Lista agrupada por día ("MIÉRCOLES 9 DE DICIEMBRE"), como Luciana. */
export function BookingList({ items, slug, bizName, empty }: { items: BookingView[]; slug: string; bizName: string; empty: string }) {
  if (!items.length) return <p className="card p-4 text-center text-sm text-[var(--soft)]">{empty}</p>;
  const days = [...new Set(items.map((b) => b.dayKey))];
  return (
    <div className="space-y-5">
      {days.map((d) => {
        const list = items.filter((b) => b.dayKey === d);
        return (
          <section key={d} className="space-y-3">
            <h3 className="text-[13px] font-bold uppercase tracking-[.12em] text-[var(--soft)]">{list[0].dayLabel}</h3>
            {list.map((b) => (
              <BookingCard key={b.id} b={b} slug={slug} bizName={bizName} />
            ))}
          </section>
        );
      })}
    </div>
  );
}
