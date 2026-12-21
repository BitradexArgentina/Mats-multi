"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { IconArrow, IconBank, IconCal, IconCard, IconCheck, IconClock } from "@/components/icons";

/** Cuánto dura cada paso de la reserva de muestra (ms). */
const STEPS = [1500, 750, 1300, 900, 1100, 1300, 900, 4200];
const LAST = STEPS.length - 1;

const SERVICES = [
  { img: 4, name: "Limpieza facial profunda", min: 60, price: "$38.000" },
  { img: 2, name: "Coloración completa", min: 120, price: "$62.000" },
  { img: 3, name: "Balayage y matiz", min: 180, price: "$120.000" },
];
const DAYS = [["Mar", 8], ["Mié", 9], ["Jue", 10], ["Vie", 11]] as const;
const SLOTS = ["10:00", "11:30", "13:00", "14:30", "15:30", "17:00"];
const TAKEN = ["11:30", "14:30"];

function Sample() {
  return <span className="lx-sample">Ejemplo</span>;
}

/**
 * Celular de la portada: una reserva completa en loop (servicio, día y hora, seña, confirmado).
 * Se pausa fuera de pantalla. Con «reducir movimiento» queda quieto en el turno confirmado.
 */
export function BookingPhone() {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [play, setPlay] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const sync = () => {
      setPlay(visible && !mq.matches);
      if (mq.matches) setStep(LAST);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    });
    io.observe(el);
    mq.addEventListener("change", sync);
    return () => {
      io.disconnect();
      mq.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    if (!play) return;
    const t = setTimeout(() => setStep((s) => (s + 1) % STEPS.length), STEPS[step]);
    return () => clearTimeout(t);
  }, [play, step]);

  const screen = step < 2 ? 0 : step < 5 ? 1 : step < LAST ? 2 : 3;
  const pane = (i: number) => `lx-pane ${screen === i ? "is-on" : screen > i ? "is-past" : ""}`;
  const done = step === LAST;

  return (
    <div ref={ref} role="img" aria-label="Ejemplo de una reserva: se elige el servicio, el día y la hora, se paga la seña y el turno queda confirmado." className="lx-stage">
      <div aria-hidden className="lx-phone">
        <div className="lx-screen">
          <div className="lx-top">
            <img src="/brand/mats-mark-sm.png" alt="" width={62} />
            <span>Mats Studio</span>
          </div>
          <div className="lx-bar">
            {[0, 1, 2, 3].map((i) => (
              <i key={i} className={screen >= i ? "is-on" : ""} />
            ))}
          </div>

          <div className="lx-panes">
            {/* 1. Servicio */}
            <div className={pane(0)}>
              <p className="lx-h">Elegí tu servicio</p>
              <div className="space-y-2.5">
                {SERVICES.map((s, i) => (
                  <div key={s.name} className={`lx-row ${i === 0 && step >= 1 ? "is-pick" : ""}`}>
                    <img src={`/landing/mini-${s.img}.webp`} alt="" width={58} height={58} />
                    <span className="min-w-0">
                      <b>{s.name}</b>
                      <small>
                        <IconClock size={11} /> {s.min} min
                      </small>
                      <em>{s.price}</em>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 2. Día y hora */}
            <div className={pane(1)}>
              <p className="lx-h">Elegí día y horario</p>
              <div className="grid grid-cols-4 gap-1.5">
                {DAYS.map(([d, n]) => (
                  <span key={n} className={`lx-day ${n === 10 && step >= 3 ? "is-pick" : ""}`}>
                    <small>{d}</small>
                    <b>{n}</b>
                  </span>
                ))}
              </div>
              <p className="mb-2 mt-5 text-[11px] text-[var(--soft)]">Horarios libres</p>
              <div className="grid grid-cols-2 gap-2">
                {SLOTS.map((h) => (
                  <span key={h} className={`lx-slot ${TAKEN.includes(h) ? "is-off" : ""} ${h === "15:30" && step >= 4 ? "is-pick" : ""}`}>
                    {h}
                  </span>
                ))}
              </div>
              <span className={`lx-go ${step >= 4 ? "" : "is-wait"}`}>
                Continuar <IconArrow size={14} />
              </span>
            </div>

            {/* 3. Seña */}
            <div className={pane(2)}>
              <p className="lx-h">Dejá tu seña</p>
              <div className="lx-sum">
                <span>Limpieza facial<b>$38.000</b></span>
                <span>Jue 10, 15:30 hs</span>
                <span className="lx-tot">Seña 30%<b>$11.400</b></span>
              </div>
              <div className="mt-3 space-y-2">
                <span className="lx-pay is-pick">
                  <IconCard size={17} /> Mercado Pago
                </span>
                <span className="lx-pay">
                  <IconBank size={17} /> Transferencia
                </span>
              </div>
              <span className={`lx-go ${step >= 6 ? "is-tap" : ""}`}>{step >= 6 ? "Procesando…" : "Pagar seña"}</span>
            </div>

            {/* 4. Confirmado */}
            <div className={`${pane(3)} text-center`}>
              <svg viewBox="0 0 80 80" className="lx-ok" fill="none">
                <circle cx="40" cy="40" r="36" pathLength="1" />
                <path d="m25 41 10.5 10.5L56 30" pathLength="1" />
              </svg>
              <p className="font-display text-[29px] leading-none">Turno confirmado</p>
              <div className="lx-ticket">
                <b>Limpieza facial profunda</b>
                <span>
                  <IconCal size={13} /> Jueves 10, 15:30 hs
                </span>
                <span>
                  <IconCheck size={13} /> Seña de $11.400 paga
                </span>
              </div>
              <p className="mt-3 text-[11px] leading-snug text-[var(--soft)]">Te mandamos un recordatorio antes de tu turno.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Lo que ve el negocio al mismo tiempo */}
      <div aria-hidden className={`lx-float lx-float-a ${done ? "is-on" : ""}`}>
        <span className="flex items-center justify-between gap-2">
          <b className="whitespace-nowrap text-[12px] text-[var(--pk)]">Nueva reserva</b>
          <Sample />
        </span>
        <span className="mt-1 block text-[13px] font-semibold leading-tight">Limpieza facial</span>
        <span className="block text-[12px] text-[var(--soft)]">Jueves 10, 15:30 hs</span>
      </div>
      <div aria-hidden className="lx-float lx-float-b is-on">
        <span className="flex items-center justify-between gap-2">
          <b className="text-[12.5px]">Tu día</b>
          <Sample />
        </span>
        <b className="price mt-1 block text-[24px] leading-none">{done ? "$184.000" : "$172.600"}</b>
        <span className="mt-1 block text-[12px] text-[var(--soft)]">{done ? 9 : 8} turnos confirmados</span>
      </div>
    </div>
  );
}
