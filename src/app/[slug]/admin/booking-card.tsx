"use client";

import { useState, useTransition } from "react";
import { waLink } from "@/lib/whatsapp";
import { bookingStatus } from "./actions";

export type BookingView = {
  id: string;
  status: string;
  statusLabel: string;
  time: string;
  day: string;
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
};

type Kind = "aceptar" | "cancelar" | "rechazar" | "recordar";

/** Turno del día como en Luciana: hora, servicio, cliente, detalle y botones que avisan por WhatsApp. */
export function BookingCard({
  b,
  slug,
  bizName,
}: {
  b: BookingView;
  slug: string;
  bizName: string;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const first = b.client.split(" ")[0] || "";

  const MSG: Record<Kind, string> = {
    aceptar: `Hola ${first}! Te confirmamos tu turno de ${b.service} el ${b.when} en ${bizName}. Reserva N° ${b.no}. ¡Te esperamos!`,
    cancelar: `Hola ${first}, te escribimos de ${bizName}: tuvimos que cancelar tu turno de ${b.service} del ${b.when}. Escribinos y lo reprogramamos.`,
    rechazar: `Hola ${first}, te escribimos de ${bizName}: no pudimos confirmar tu reserva de ${b.service} del ${b.when}. Si querés, elegí otro horario y te lo confirmamos.`,
    recordar: `Hola ${first}! Te recordamos tu turno de ${b.service} el ${b.when} en ${bizName}. ¡Te esperamos!`,
  };

  function act(kind: Kind) {
    setErr("");
    const href = b.phone ? waLink(b.phone, MSG[kind]) : "";
    if (kind === "recordar") {
      if (href) window.open(href, "_blank", "noopener");
      return;
    }
    // La pestaña se abre en el mismo clic (si no, el celular la bloquea) y recién
    // se manda a WhatsApp cuando la base confirmó el cambio; si falla, se cierra.
    const win = href ? window.open("", "_blank") : null;
    start(async () => {
      const r = await bookingStatus(
        slug,
        b.id,
        kind === "aceptar" ? "reservado" : "cancelado",
      );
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

  const isPending = b.status === "pendiente";
  const isBooked = b.status === "reservado";
  const btn =
    "flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold transition disabled:opacity-50";

  return (
    <article className="card space-y-3 !rounded-2xl p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-[64px] text-center">
          <b className="font-head brand block text-[22px] leading-none">
            {b.time}
          </b>
          <span className="muted text-[11px]">{b.day}</span>
        </div>
        <div className="min-w-0 flex-1">
          <b className="line-clamp-2 block text-[15px] leading-snug">{b.service}</b>
          <span className="block truncate text-sm">{b.client}</span>
          {b.phone && (
            <a href={`tel:${b.phone}`} className="muted text-xs underline">
              {b.phone}
            </a>
          )}
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            isBooked
              ? "bg-emerald-400/15 text-emerald-300"
              : isPending
                ? "bg-amber-400/15 text-amber-200"
                : "bg-white/10"
          }`}
        >
          {b.statusLabel}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-xl border border-[var(--hair)] bg-[var(--s1)] p-3 text-[13px]">
        <dt className="muted">Profesional</dt>
        <dd className="text-right">{b.pro}</dd>
        <dt className="muted">Total</dt>
        <dd className="text-right">{b.total}</dd>
        <dt className="muted">Seña</dt>
        <dd className="text-right">{b.sena}</dd>
        <dt className="muted">Medio de pago</dt>
        <dd className="text-right">{b.pay}</dd>
        <dt className="muted">Resta cobrar</dt>
        <dd className="brand text-right font-semibold">{b.rest}</dd>
        <dt className="muted">N° reserva</dt>
        <dd className="text-right">{b.no}</dd>
      </dl>

      {err && <p className="text-sm text-red-300">{err}</p>}
      {!b.phone && (
        <p className="muted text-xs">
          Este turno no tiene teléfono: los botones cambian el estado sin
          avisar.
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        {isPending && (
          <button
            disabled={pending}
            onClick={() => act("aceptar")}
            className={`${btn} col-span-2 border-transparent bg-emerald-500 text-[#06130c]`}
          >
            Aceptar y avisar al cliente
          </button>
        )}
        {isPending && (
          <button
            disabled={pending}
            onClick={() => act("rechazar")}
            className={`${btn} border-red-400/50 text-red-300`}
          >
            Rechazar turno
          </button>
        )}
        {isBooked && (
          <button
            disabled={pending}
            onClick={() => act("cancelar")}
            className={`${btn} border-red-400/50 text-red-300`}
          >
            Cancelar turno
          </button>
        )}
        {(isPending || isBooked) && (
          <button
            disabled={pending || !b.phone}
            onClick={() => act("recordar")}
            className={`${btn} border-[var(--gold-line)] text-[var(--pk)]`}
          >
            Recordar turno
          </button>
        )}
      </div>
    </article>
  );
}
