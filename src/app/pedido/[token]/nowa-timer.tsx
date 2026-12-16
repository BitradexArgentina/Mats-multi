"use client";

import { useEffect, useState } from "react";

/** Reserva por transferencia sin comprobante: minutos desde la reserva y cuándo se libera el horario. */
export function NowaTimer({ createdAt, warn, free }: { createdAt: string; warn: number; free: number }) {
  const [now, setNow] = useState<number | null>(null);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const t0 = setTimeout(tick, 0);
    const t = setInterval(tick, 15_000);
    const onSent = () => setSent(true);
    window.addEventListener("mats-wa-sent", onSent);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
      window.removeEventListener("mats-wa-sent", onSent);
    };
  }, []);
  if (now === null || sent) return null;
  const mins = Math.max(0, Math.floor((now - new Date(createdAt).getTime()) / 60_000));
  const left = free - mins;
  if (left <= 0)
    return (
      <div className="card border-amber-400/40 p-4 text-center text-[14px]">
        <b className="block">Tu horario se está liberando</b>
        <span className="text-[var(--soft)]">Si ya transferiste, enviá el comprobante ahora por WhatsApp.</span>
      </div>
    );
  const late = mins >= warn;
  return (
    <div className={`card flex items-center gap-3 p-4 ${late ? "border-amber-400/50" : ""}`}>
      <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-[var(--brand)] text-center leading-none">
        <span>
          <b className="block text-[18px]">{mins}</b>
          <small className="text-[10px] text-[var(--soft)]">min</small>
        </span>
      </div>
      <p className="text-[13.5px] leading-snug">
        <b className="block">{late ? `Te quedan ${left} minutos` : "Reservaste hace " + mins + (mins === 1 ? " minuto" : " minutos")}</b>
        <span className="text-[var(--soft)]">
          Enviá el comprobante por WhatsApp antes de los {free} minutos para que el horario siga siendo tuyo. ¡Gracias!
        </span>
      </p>
    </div>
  );
}
