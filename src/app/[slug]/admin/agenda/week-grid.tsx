"use client";

import { useState } from "react";
import { BookingCard, type BookingView } from "../booking-card";

export type WeekDay = { k: string; dow: string; day: number; today: boolean; off: boolean };
export type WeekBlock = { id: string; k: string; top: number; h: number; time: string; label: string; st: string };

const TONE: Record<string, string> = {
  reservado: "bg-[#15803d]",
  pendiente: "bg-[#b45309]",
  completado: "bg-[#1e3a8a]",
  bloqueado: "bg-[#374151]",
};

/**
 * Agenda semanal igual a la de Luciana Moyano Studio: grilla de lunes a domingo con las horas al costado,
 * cada turno en su lugar y su largo; lo vacío es horario libre. Tocar un turno abre su ficha completa.
 */
export function WeekGrid({ days, blocks, hours, height, views, slug, bizName }: { days: WeekDay[]; blocks: WeekBlock[]; hours: { label: string; top: number }[]; height: number; views: BookingView[]; slug: string; bizName: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const view = open ? views.find((v) => v.id === open) : null;
  return (
    <>
      <div className="overflow-x-auto">
        <div className="grid min-w-[340px] gap-[2px]" style={{ gridTemplateColumns: "38px repeat(7, minmax(0, 1fr))" }}>
          <div>
            <div className="h-[34px]" />
            <div className="relative" style={{ height }}>
              {hours.map((h) => (
                <span key={h.label} className="absolute left-0 -translate-y-[5px] text-[9.5px] tabular-nums text-[var(--soft)]" style={{ top: h.top }}>
                  {h.label}
                </span>
              ))}
            </div>
          </div>
          {days.map((d) => (
            <div key={d.k}>
              <div className={`flex h-[34px] flex-col items-center justify-center leading-[1.05] ${d.today ? "rounded-[10px] bg-[color-mix(in_srgb,var(--pk)_30%,transparent)]" : ""}`}>
                <small className="text-[9.5px] uppercase opacity-75">{d.dow}</small>
                <b className="text-[14px]">{d.day}</b>
              </div>
              <div
                className="relative rounded-lg bg-white/[.04]"
                style={{
                  height,
                  backgroundImage: d.off
                    ? "repeating-linear-gradient(45deg, rgba(255,255,255,.03) 0 6px, transparent 6px 12px)"
                    : "linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px)",
                  backgroundSize: d.off ? undefined : "100% 52px",
                }}
              >
                {blocks
                  .filter((b) => b.k === d.k)
                  .map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setOpen(b.id)}
                      className={`absolute inset-x-[1px] flex flex-col overflow-hidden rounded-md px-[3px] py-[2px] text-left text-[9.5px] leading-[1.15] text-white ${TONE[b.st] ?? "bg-[var(--pk)]"}`}
                      style={{ top: b.top, height: b.h }}
                    >
                      <b className="text-[10px]">{b.time}</b>
                      <span className="truncate">{b.label}</span>
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="muted text-[12px]">Tocá un turno para ver el detalle. Lo vacío es horario libre.</p>
      <p className="muted flex flex-wrap gap-3 text-[11px]">
        <span>🟢 Reservado</span>
        <span>🟠 Por confirmar</span>
        <span>🔵 Atendido</span>
        <span>⚫ Bloqueado</span>
      </p>
      {view && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" onClick={(e) => e.target === e.currentTarget && setOpen(null)}>
          <div className="max-h-[88vh] w-full max-w-md space-y-2 overflow-y-auto">
            <BookingCard b={view} slug={slug} bizName={bizName} />
            <button type="button" onClick={() => setOpen(null)} className="btn btn-outline !min-h-11 w-full bg-[var(--s1)]">
              Cerrar
            </button>
          </div>
        </div>
      )}
    </>
  );
}
