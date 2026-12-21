"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Texto que sube palabra por palabra dentro de un <Reveal> (o al cargar, con la clase lx-now en el padre). */
export function Words({ text, from = 0, className = "" }: { text: string; from?: number; className?: string }) {
  return text.split(" ").map((w, i) => (
    <Fragment key={i}>
      <span className="lx-w">
        <span className={className} style={{ "--i": from + i } as CSSProperties}>
          {w}
        </span>
      </span>{" "}
    </Fragment>
  ));
}

/** Palabra que va cambiando sola. first es la que se ve sin JS y con «reducir movimiento». */
export function Rotor({ first, words }: { first: string; words: string[] }) {
  const all = [first, ...words];
  const [i, setI] = useState(0);
  useEffect(() => {
    if (still()) return;
    const t = setInterval(() => setI((n) => (n + 1) % all.length), 2200);
    return () => clearInterval(t);
  }, [all.length]);
  return (
    <>
      <span className="sr-only">{first}</span>
      <span aria-hidden key={i} className="lx-rot">
        {all[i]}
      </span>
    </>
  );
}

/** Número que corre hasta su valor cuando entra en pantalla. */
export function Count({ from, to, suffix }: { from: number; to: number; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(to);
  useEffect(() => {
    const el = ref.current;
    if (!el || still()) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / 1400);
        setN(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [from, to]);
  return (
    <span ref={ref}>
      {n}
      {suffix}
    </span>
  );
}
