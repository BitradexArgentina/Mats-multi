"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/**
 * Aparición al hacer scroll. El HTML sale visible (sin JS se ve todo): solo se esconde lo que
 * todavía está debajo de la pantalla, y se muestra una vez cuando entra.
 * fx: tarjeta con efecto (sigue al mouse en compu; en celular se enciende al pasar por el centro).
 */
export function Reveal({ children, className = "", delay = 0, fx = false }: { children: ReactNode; className?: string; delay?: number; fx?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const obs: IntersectionObserver[] = [];
    if (el.getBoundingClientRect().top >= innerHeight) {
      el.dataset.rv = "wait";
      const io = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
          el.dataset.rv = "in";
          io.disconnect();
        },
        { rootMargin: "0px 0px -8% 0px" },
      );
      io.observe(el);
      obs.push(io);
    }
    if (!fx) return () => obs.forEach((o) => o.disconnect());

    const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.style.setProperty("--mx", `${x * 100}%`);
      el.style.setProperty("--my", `${y * 100}%`);
      // Las tarjetas grandes se inclinan menos.
      const k = Math.min(9, 2400 / r.width);
      el.style.setProperty("--rx", `${(0.5 - y) * k}deg`);
      el.style.setProperty("--ry", `${(x - 0.5) * k}deg`);
    };
    const leave = () => {
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
    };
    if (mouse) {
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", leave);
    } else {
      const mid = new IntersectionObserver(([e]) => el.toggleAttribute("data-mid", e.isIntersecting), { rootMargin: "-38% 0px -38% 0px" });
      mid.observe(el);
      obs.push(mid);
    }
    return () => {
      obs.forEach((o) => o.disconnect());
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [fx]);
  return (
    <div ref={ref} className={`${fx ? "fx " : ""}${className}`} style={delay ? ({ "--d": `${delay}ms` } as CSSProperties) : undefined}>
      {children}
    </div>
  );
}
