"use client";

import { useEffect, useRef, useState } from "react";

/** Capítulos del video: segundo en que empieza cada paso. */
const STEPS: { at: number; t: string; d: string }[] = [
  { at: 0, t: "Entra y elige el servicio", d: "Ve fotos, precio, duración y qué incluye." },
  { at: 6.7, t: "Elige día y horario", d: "Solo aparecen los horarios libres de verdad." },
  { at: 12.41, t: "Completa sus datos", d: "Sin crear una cuenta ni descargar nada." },
  { at: 16.24, t: "Paga la seña", d: "Mercado Pago o transferencia, seña o pago total." },
  { at: 25.24, t: "Turno confirmado", d: "El negocio confirma el pago y cada cliente recibe su tarjeta de turno." },
  { at: 31.24, t: "Le llega el WhatsApp", d: "Con el mensaje ya escrito: el negocio solo toca enviar." },
  { at: 35.74, t: "Y también el mail", d: "Con el día, la hora, la dirección y el link para cambiarlo." },
];
const END = 39.74;

/** Una reserva real grabada en la tienda demo. Se descarga y arranca recién cuando se ve; cada paso se puede tocar. */
export function RealVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [on, setOn] = useState(false);
  // Pausa pedida por la persona: el scroll no la vuelve a arrancar.
  const held = useRef(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    held.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) v.pause();
        else if (!held.current) v.play().catch(() => {});
      },
      { threshold: 0.35 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!on) return;
    let raf = 0;
    const tick = () => {
      setTime(ref.current?.currentTime ?? 0);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on]);

  const cur = STEPS.findLastIndex((s) => time >= s.at - 0.05);
  const fill = (i: number) => Math.max(0, Math.min(1, (time - STEPS[i].at) / ((STEPS[i + 1]?.at ?? END) - STEPS[i].at)));
  const play = () => {
    held.current = false;
    ref.current?.play().catch(() => {});
  };
  const toggle = () => {
    if (!on) return play();
    held.current = true;
    ref.current?.pause();
  };
  const go = (i: number) => {
    if (!ref.current) return;
    ref.current.currentTime = STEPS[i].at;
    setTime(STEPS[i].at);
    play();
  };

  return (
    <div className="grid items-center gap-5 lg:grid-cols-[320px_1fr] lg:gap-20">
      {/* Celular: el paso actual arriba del video. */}
      <div aria-hidden className="min-h-[76px] text-center lg:hidden">
        <div key={cur} className="lx-swap">
          <b className="block font-display text-[27px] leading-tight text-[var(--pk)]">
            {cur + 1}. {STEPS[cur].t}
          </b>
          <span className="mt-1 block text-[14.5px] leading-snug text-[var(--soft)]">{STEPS[cur].d}</span>
        </div>
      </div>
      <div className="relative mx-auto w-full max-w-[300px] lg:max-w-none">
        <div aria-hidden className="lx-glow absolute -inset-12 rounded-full bg-[radial-gradient(closest-side,rgba(212,170,85,.26),transparent)]" />
        <div className="relative rounded-[42px] border border-[var(--gold-line)] bg-[#050505] p-[9px] shadow-[0_40px_80px_-30px_rgba(0,0,0,.95),inset_0_1px_0_rgba(255,226,160,.18)]">
          <video
            ref={ref}
            src="/landing/video/reserva.mp4"
            poster="/landing/video/reserva.webp"
            width={600}
            height={1298}
            muted
            loop
            playsInline
            preload="none"
            onPlay={() => setOn(true)}
            onPause={() => setOn(false)}
            aria-label="Grabación de una reserva real en la tienda demo Mats Studio: elegir servicio, día y horario, datos, seña, turno confirmado, WhatsApp y mail."
            className="block aspect-[600/1298] w-full rounded-[34px] bg-black object-cover"
          />
          <button type="button" onClick={toggle} aria-label={on ? "Pausar video" : "Reproducir video"} className="absolute inset-0 grid place-items-center rounded-[42px]">
            {!on && (
              <span className="grid h-[72px] w-[72px] place-items-center rounded-full bg-[image:var(--metal)] text-[#17130b] shadow-[0_14px_34px_-8px_#000]">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M7 4.5v15l12.5-7.5z" />
                </svg>
              </span>
            )}
          </button>
        </div>
        <div className="relative mt-4 flex gap-1.5 lg:hidden">
          {STEPS.map((s, i) => (
            <button key={s.at} type="button" onClick={() => go(i)} aria-label={`Paso ${i + 1}: ${s.t}`} className="flex-1 py-3">
              <span className="block h-1 overflow-hidden rounded-full bg-[var(--gold-soft)]">
                <span className="block h-full origin-left bg-[var(--pk)]" style={{ transform: `scaleX(${fill(i)})` }} />
              </span>
            </button>
          ))}
        </div>
      </div>
      <ol className="hidden lg:block">
        {STEPS.map((s, i) => (
          <li key={s.at}>
            <button type="button" onClick={() => go(i)} aria-current={i === cur ? "step" : undefined} className={`relative block w-full py-4 pl-7 text-left transition-opacity duration-300 ${i === cur ? "" : "opacity-50 hover:opacity-90"}`}>
              <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] overflow-hidden bg-[var(--gold-soft)]">
                <span className="block h-full origin-top bg-[var(--pk)]" style={{ transform: `scaleY(${fill(i)})` }} />
              </span>
              <b className="block font-display text-[28px] font-semibold leading-tight">{s.t}</b>
              <span className="mt-1 block text-[15px] text-[var(--soft)]">{s.d}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
