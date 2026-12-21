"use client";

import { useState, useTransition } from "react";
import { waLink } from "@/lib/whatsapp";
import { nowMs } from "@/lib/slots";
import { betaOn } from "@/lib/beta";
import { clientMsg } from "@/lib/client-msg";
import { bookingStatus, hideBooking, markNoshow, waConfirm } from "./actions";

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
  /** Link «Tu turno» de el cliente (ver, cambiar o cancelar). */
  link?: string;
  /** El cliente todavía no tocó «Enviar comprobante por WhatsApp». */
  noWa?: boolean;
  /** La tienda deja que el cliente cambie o cancele su turno. */
  selfOn?: boolean;
  /** Dirección del local (para el recordatorio). */
  addr?: string;
  past: boolean;
  noshow: boolean;
  /** El cliente confirmó desde el recordatorio por email. */
  ok?: boolean;
  /** Ya se mandó la confirmación del turno por WhatsApp (se manda una sola vez). */
  waConf?: boolean;
  /** El turno se reprogramó: horario anterior («Antes: …»). */
  moved?: string;
  /** Veces que el cliente lo cambió desde su link (aunque no sepamos el horario anterior). */
  moves?: number;
  /** Inicio y fin (ms) para marcar el turno en curso y el siguiente. */
  s?: number;
  e?: number;
  canNoshow: boolean;
  credit: string;
  /** Cuidados después del servicio de este servicio (si la tienda los escribió). */
  care?: string;
  /** Link de reseñas en Google de la tienda. */
  rev?: string;
};

type Kind =
  | "aceptar"
  | "rechazar"
  | "cobrar"
  | "confirmado"
  | "recordar"
  | "demora"
  | "libre"
  | "reprogramar"
  | "cancelar"
  | "resena"
  | "cuidados";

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
export function BookingCard({
  b,
  slug,
  bizName,
  mark,
}: {
  b: BookingView;
  slug: string;
  bizName: string;
  mark?: "now" | "next";
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const [sure, setSure] = useState<Kind | null>(null);
  const [del, setDel] = useState(false);
  const [sent, setSent] = useState(Boolean(b.waConf));
  const first = b.client.split(" ")[0] || "";

  // Mensajes como Luciana: cortos, cálidos, con la marca y el link (tarjeta del turno o la tienda).
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const c = {
    first,
    biz: bizName,
    service: b.service,
    when: b.when,
    time: b.time,
    addr: b.addr,
    link: b.link && origin ? `${origin}${b.link}` : "",
    store: origin ? `${origin}/${slug}` : "",
    selfOn: b.selfOn,
    rev: b.rev,
  };
  const MSG: Partial<Record<Kind, string>> = {
    aceptar: clientMsg.confirmado(c),
    confirmado: clientMsg.confirmado(c),
    rechazar: clientMsg.rechazar(c),
    recordar: clientMsg.recordar(c),
    demora: clientMsg.demora(c),
    libre: clientMsg.libre(c),
    reprogramar: clientMsg.reprogramar(c),
    cancelar: clientMsg.cancelar(c),
    resena: clientMsg.resena(c),
    cuidados: b.care ? clientMsg.cuidados(c, b.care) : "",
  };

  const NEXT: Partial<Record<Kind, "reservado" | "cancelado" | "completado">> =
    {
      aceptar: "reservado",
      rechazar: "cancelado",
      cancelar: "cancelado",
      cobrar: "completado",
    };

  function act(kind: Kind) {
    setErr("");
    // Cancelar, rechazar y cobrar piden un segundo toque para no tocarlos sin querer.
    if (
      (kind === "cancelar" || kind === "rechazar" || kind === "cobrar") &&
      sure !== kind
    )
      return setSure(kind);
    setSure(null);
    const text = MSG[kind];
    const href = b.phone && text ? waLink(b.phone, text) : "";
    const next = NEXT[kind];
    // «Turno reservado»: la confirmación por WhatsApp sale una sola vez por turno (la base lo marca).
    if (kind === "confirmado") {
      if (sent || !href) return;
      const win = window.open("", "_blank");
      start(async () => {
        const r = await waConfirm(slug, b.id);
        setSent(true);
        if (!r.first) {
          win?.close();
          setErr(r.error ?? "La confirmación de este turno ya se envió.");
          return;
        }
        if (win) {
          win.opener = null;
          win.location.href = href;
        }
      });
      return;
    }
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
      // Aceptar ya manda la confirmación: queda marcada para no repetirla.
      if (kind === "aceptar" && href) {
        const c2 = await waConfirm(slug, b.id);
        setSent(true);
        if (!c2.first) {
          win?.close();
          return;
        }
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
      className={`flex h-[34px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[12.5px] font-semibold transition hover:brightness-125 disabled:opacity-40 ${TONE[t]} ${wide ? "w-full" : ""}`}
    >
      {sure === k ? "Tocá de nuevo para confirmar" : label}
    </button>
  );

  const isPending = b.status === "pendiente";
  const isBooked = b.status === "reservado";
  const live = (isPending || isBooked) && !b.past;
  // Turno ya hecho (reservado que pasó o completado): reseña, «No vino», cuidados y cobrar el resto.
  const past2 =
    (b.past && (isBooked || b.status === "completado")) || b.canNoshow;
  // Como Luciana: si ya pagó todo, una sola línea «Pagó el total».
  const paidAll =
    Boolean(b.sena) &&
    b.sena.replace(/ ✓$/, "") === b.total &&
    b.sena.endsWith("✓");
  const rows: [string, string, string, boolean?][] = [
    ["👩", "Profesional", b.pro],
    ...(paidAll
      ? ([["💰", "Pagó el total", b.total]] as [string, string, string][])
      : ([
          ["💰", "Total del servicio", b.total],
          ["💵", "Seña", b.sena],
        ] as [string, string, string][])),
    ["🎟️", "Descuento", b.credit],
    ["💳", "Medio de pago", b.pay],
    ["⏳", "Resta cobrar", b.rest, true],
    ["🧾", "N.º de reserva", b.no],
  ];

  return (
    <article
      className={`card relative overflow-hidden !rounded-2xl p-3.5 pl-[18px] ${mark === "now" ? "!border-amber-300 bg-amber-300/[.07] ring-2 ring-amber-300/70" : mark === "next" ? "!border-sky-400 bg-sky-400/[.06] ring-2 ring-sky-400/60" : ""}`}
    >
      <span
        aria-hidden
        className={`absolute inset-y-0 left-0 w-1.5 ${mark === "now" ? "bg-amber-300" : mark === "next" ? "bg-sky-400" : tone.bar}`}
      />
      {mark && (
        <span
          className={`mb-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${mark === "now" ? "bg-amber-300 text-[#1a1203]" : "bg-sky-400 text-[#04121c]"}`}
        >
          {mark === "now" ? "● En curso ahora" : "➜ Siguiente turno"}
        </span>
      )}
      {(b.moved || (b.moves ?? 0) > 0) && b.status !== "bloqueado" && (
        <div className="mb-3 rounded-xl border border-violet-400/50 bg-violet-400/[.10] px-3 py-2 text-[13px] leading-snug">
          <b className="block text-violet-200">
            🔁 El cliente reprogramó este turno
          </b>
          {b.moved ? (
            <span className="text-[var(--soft)]">
              <s>{b.moved.replace(/^Antes: /, "")}</s> →{" "}
              <b className="text-[var(--ink)]">{b.when}</b>
            </span>
          ) : (
            <span className="text-[var(--soft)]">
              Nuevo horario: <b className="text-[var(--ink)]">{b.when}</b>
            </span>
          )}
        </div>
      )}
      <div className="flex items-start gap-3">
        <div className="min-w-[54px]">
          <b className="block text-[21px] font-bold leading-none tracking-tight">
            {b.time}
          </b>
          <span className="muted text-[12px]">{b.end}</span>
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <b className="text-[15.5px] leading-snug">{b.service}</b>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${b.noshow ? "bg-red-500 text-white" : tone.pill}`}
            >
              {b.noshow ? "No vino" : b.statusLabel}
            </span>
          </div>
          {b.client && (
            <span className="flex flex-wrap items-center gap-2 text-[14px] text-[var(--soft)]">
              {b.client}
              {b.ok && (
                <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                  ✓ Confirmó que viene
                </span>
              )}
            </span>
          )}
          {b.noWa && (
            <span className="block rounded-lg border border-amber-400/40 bg-amber-400/[.08] px-2.5 py-1 text-[12.5px] text-amber-200">
              ⏳ Todavía no envió el comprobante por WhatsApp
            </span>
          )}
          {b.phone && (
            <a
              href={`tel:${b.phone}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-400/[.08] px-2.5 py-0.5 text-[12.5px] font-semibold text-emerald-200"
            >
              📱 {b.phone}
            </a>
          )}
        </div>
      </div>

      {b.status !== "bloqueado" && (
        <dl className="mt-2.5 space-y-1 rounded-xl border border-[var(--hair2)] bg-black/40 px-3 py-2 text-[13px]">
          {rows
            .filter(([, , v]) => v)
            .map(([icon, label, value, accent]) => (
              <div
                key={label}
                className="flex items-center justify-between gap-3"
              >
                <dt className="muted">
                  {icon} {label}
                </dt>
                <dd
                  className={`text-right font-semibold ${accent ? "text-amber-300" : ""}`}
                >
                  {value}
                </dd>
              </div>
            ))}
        </dl>
      )}

      {err && <p className="mt-2 text-sm text-red-300">{err}</p>}

      {(live || past2) && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {live && (
            <>
              {isPending &&
                btn("aceptar", "solid", "✅ Aceptar y avisar al cliente", true)}
              {isBooked &&
                b.rest &&
                btn("cobrar", "gold", `💵 Cobrar resto ${b.rest}`)}
              {isBooked &&
                (sent ? (
                  <span className="flex h-[34px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-400/30 px-3 text-[12.5px] font-semibold text-emerald-300/80">
                    ✓ Confirmación enviada
                  </span>
                ) : (
                  btn("confirmado", "green", "✅ Turno reservado")
                ))}
              {btn("recordar", "green", "🔔 Recordatorio")}
              {isBooked && btn("demora", "gold", "⏳ Demora 15 min")}
              {isBooked && btn("libre", "green", "🟢 Estoy libre")}
              {btn("reprogramar", "violet", "🔄 Reprogramar")}
              {isPending
                ? btn("rechazar", "red", "Rechazar")
                : btn("cancelar", "red", "Cancelar")}
            </>
          )}
          {past2 && (
            <>
              {isBooked &&
                b.past &&
                !b.noshow &&
                btn(
                  "cobrar",
                  "gold",
                  b.rest ? `💵 Cobrar resto ${b.rest}` : "✔️ Marcar realizado",
                )}
              {b.phone &&
                (b.link || b.rev) &&
                b.past &&
                !b.noshow &&
                btn("resena", "green", "⭐ Pedir reseña")}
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
                  className={`flex h-[34px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[12.5px] font-semibold transition hover:brightness-125 disabled:opacity-40 ${b.noshow ? TONE.gold : TONE.red}`}
                >
                  {b.noshow ? "↩️ Sí vino (deshacer)" : "🚫 No vino"}
                </button>
              )}
              {b.phone &&
                b.care &&
                b.past &&
                !b.noshow &&
                btn("cuidados", "green", "💅 Enviar cuidados")}
            </>
          )}
        </div>
      )}
      {betaOn(slug) && (
        /* Eliminar: cualquier turno; pide un segundo toque y queda en Historial → Eliminados (se puede restaurar). */
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!del) return setDel(true);
              setDel(false);
              start(async () => {
                const r = await hideBooking(slug, b.id, true);
                if (!r.ok) setErr(r.error ?? "Error");
              });
            }}
            onBlur={() => setDel(false)}
            className={`flex h-[30px] items-center gap-1 rounded-full border px-3 text-[12px] font-semibold transition disabled:opacity-40 ${del ? "border-red-400 bg-red-500/15 text-red-200" : "border-red-400/30 text-red-300/80 hover:brightness-125"}`}
          >
            {del
              ? live
                ? "Tocá de nuevo: se cancela sin avisar y se elimina"
                : "Tocá de nuevo para eliminar"
              : "🗑 Eliminar"}
          </button>
        </div>
      )}
    </article>
  );
}

/** Lista agrupada por día ("MIÉRCOLES 9 DE DICIEMBRE"), como Luciana. */
export function BookingList({
  items,
  slug,
  bizName,
  empty,
  tz,
}: {
  items: BookingView[];
  slug: string;
  bizName: string;
  empty: string;
  tz?: string;
}) {
  if (!items.length)
    return (
      <p className="card p-4 text-center text-sm text-[var(--soft)]">{empty}</p>
    );
  const days = [...new Set(items.map((b) => b.dayKey))];
  // «Hoy» y «Mañana» bien visibles arriba de cada día, para ubicarse de un vistazo.
  const key = (ms: number) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: tz || "America/Argentina/Buenos_Aires",
    }).format(new Date(ms));
  const now = nowMs();
  const rel: Record<string, string> = {
    [key(now)]: "Hoy",
    [key(now + 864e5)]: "Mañana",
  };
  // Turno en curso (amarillo) y el siguiente (azul): solo turnos vigentes, no bloqueos ni cancelados.
  const vivo = (b: BookingView) =>
    (b.status === "reservado" || b.status === "pendiente") &&
    b.s != null &&
    b.e != null;
  const nowIds = new Set(
    items.filter((b) => vivo(b) && b.s! <= now && now < b.e!).map((b) => b.id),
  );
  const nextId = items
    .filter((b) => vivo(b) && b.s! > now)
    .sort((a, b) => a.s! - b.s!)[0]?.id;
  return (
    <div className="space-y-5">
      {days.map((d) => {
        const list = items.filter((b) => b.dayKey === d);
        return (
          <section key={d} className="space-y-3">
            <h3 className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[.12em] text-[var(--soft)]">
              {rel[d] && (
                <span className="rounded-full bg-[var(--pk)] px-2.5 py-0.5 text-[11px] tracking-[.08em] text-[#1a1208]">
                  {rel[d]}
                </span>
              )}
              {list[0].dayLabel}
            </h3>
            {list.map((b) => (
              <BookingCard
                key={b.id}
                b={b}
                slug={slug}
                bizName={bizName}
                mark={
                  nowIds.has(b.id)
                    ? "now"
                    : b.id === nextId
                      ? "next"
                      : undefined
                }
              />
            ))}
          </section>
        );
      })}
    </div>
  );
}
