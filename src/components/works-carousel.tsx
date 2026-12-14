"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import { IconArrow, IconCal } from "@/components/icons";

export type Work = { url: string; caption?: string; t?: "v"; po?: string; svc?: string };
export type WorkSvc = { id: string; name: string; price: string; dur?: string };

/** «Nuestros trabajos» igual al de Luciana Moyano Studio: tarjetas 9:14 de 150 px (190 px en pantallas grandes),
 *  movimiento constante de lado a lado (se frena mientras la clienta lo toca), visor con flechas y deslizar,
 *  servicio de cada foto con «Reservar este servicio», frase de confianza y botón «Quiero este resultado». */
export function WorksCarousel({ slug, works, svcs, pro }: { slug: string; works: Work[]; svcs: WorkSvc[]; pro?: string }) {
  const view = useRef<HTMLDivElement>(null);
  const [copies, setCopies] = useState(1);
  const [open, setOpen] = useState<number | null>(null);
  const openRef = useRef(false);
  useEffect(() => {
    openRef.current = open !== null;
  }, [open]);

  // Cuántas copias hacen falta para que la cinta no se corte (como wkInit de Luciana).
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const fit = () => {
      const one = (v.firstElementChild as HTMLElement | null)?.scrollWidth ?? 0;
      const per = copies ? one / copies : one;
      if (!per) return;
      const n = Math.max(2, Math.ceil((v.clientWidth * 2) / per) + 1);
      if (n !== copies) setCopies(n);
    };
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, [copies, works.length]);

  // Movimiento constante (26 px/s), pausa 1,2 s después de tocar, arrastre con mouse, bucle infinito.
  useEffect(() => {
    const v = view.current;
    if (!v || copies < 2) return;
    const t = v.firstElementChild as HTMLElement;
    const setW = () => t.scrollWidth / copies;
    v.scrollLeft = setW();
    const S = { pos: v.scrollLeft, user: 0, down: false, vis: true, last: performance.now(), mx: null as null | { x: number; s: number }, moved: false };
    const hold = () => (S.user = performance.now());
    const down = (e: PointerEvent) => {
      S.down = true;
      hold();
      if (e.pointerType === "mouse") {
        S.mx = { x: e.clientX, s: v.scrollLeft };
        S.moved = false;
      }
    };
    const up = () => {
      if (S.down || S.mx) {
        S.down = false;
        S.mx = null;
        hold();
      }
    };
    const move = (e: PointerEvent) => {
      if (!S.mx) return;
      const d = e.clientX - S.mx.x;
      if (Math.abs(d) > 4) S.moved = true;
      v.scrollLeft = S.mx.s - d;
      S.pos = v.scrollLeft;
    };
    const click = (e: MouseEvent) => {
      if (S.moved) {
        S.moved = false;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const c = (e.target as HTMLElement).closest<HTMLElement>("[data-i]");
      if (c) setOpen(Number(c.dataset.i));
    };
    const scroll = () => {
      const w = setW();
      if (!w) return;
      if (v.scrollLeft >= 2 * w) v.scrollLeft -= w;
      else if (v.scrollLeft < w * 0.2) v.scrollLeft += w;
      if (Math.abs(v.scrollLeft - S.pos) > 2) {
        hold();
        S.pos = v.scrollLeft;
      }
    };
    const ts = () => {
      S.down = true;
      hold();
    };
    const te = () => {
      S.down = false;
      hold();
    };
    v.addEventListener("pointerdown", down);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    v.addEventListener("pointermove", move);
    v.addEventListener("touchstart", ts, { passive: true });
    v.addEventListener("touchend", te, { passive: true });
    v.addEventListener("click", click, true);
    v.addEventListener("scroll", scroll, { passive: true });
    const io = new IntersectionObserver(
      (en) => {
        const on = en[en.length - 1].isIntersecting;
        if (on && !S.vis) {
          S.pos = v.scrollLeft;
          S.last = performance.now();
        }
        S.vis = on;
      },
      { rootMargin: "60px" },
    );
    io.observe(v);
    // Videos: se reproducen solo cuando se ven.
    const vio = new IntersectionObserver((en) => en.forEach((e) => (e.isIntersecting ? (e.target as HTMLVideoElement).play().catch(() => 0) : (e.target as HTMLVideoElement).pause())), { threshold: 0.35 });
    v.querySelectorAll("video").forEach((x) => vio.observe(x));
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(64, now - S.last) / 1000;
      S.last = now;
      if (S.vis && !S.down && !S.mx && now - S.user > 1200 && !document.hidden && !openRef.current) {
        S.pos += 26 * dt;
        v.scrollLeft = S.pos;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      vio.disconnect();
      v.removeEventListener("pointerdown", down);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      v.removeEventListener("pointermove", move);
      v.removeEventListener("touchstart", ts);
      v.removeEventListener("touchend", te);
      v.removeEventListener("click", click, true);
      v.removeEventListener("scroll", scroll);
    };
  }, [copies, works.length]);

  const card = (w: Work, i: number, k: string) => (
    <div key={k} data-i={i} className="wki">
      {w.t === "v" ? (
        <>
          <video src={w.url} muted loop playsInline preload={w.po ? "none" : "metadata"} poster={w.po || undefined} />
          <span className="wkpl">▶</span>
        </>
      ) : (
        <img src={w.url} alt={w.caption || "Trabajo del studio"} loading="lazy" decoding="async" draggable={false} />
      )}
      {w.caption && <span className="wkc">{w.caption}</span>}
    </div>
  );

  return (
    <section className="wk" aria-label="Nuestros trabajos">
      <div className="wkh">
        <div>
          <h2>Nuestros trabajos</h2>
          <small>Resultados reales del studio: mirá el antes y después de nuestras clientas</small>
        </div>
        <div className="wkcta">
          {pro && (
            <span className="wkpro">
              <i>★</i>
              {pro}
            </span>
          )}
          <a href="#servicios" className="wkgo">
            Quiero este resultado <IconArrow size={18} />
          </a>
        </div>
      </div>
      <div ref={view} className="wkv">
        <div className="wkt">{Array.from({ length: copies }, (_, c) => works.map((w, i) => card(w, i, `${c}-${i}`)))}</div>
      </div>
      {open !== null && <Viewer slug={slug} works={works} svcs={svcs} i={open} go={setOpen} />}
    </section>
  );
}

function Viewer({ slug, works, svcs, i, go }: { slug: string; works: Work[]; svcs: WorkSvc[]; i: number; go: (n: number | null) => void }) {
  const n = works.length;
  const w = works[((i % n) + n) % n];
  const p = w.svc ? svcs.find((s) => s.id === w.svc) : undefined;
  const sx = useRef<number | null>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") go(null);
      if (e.key === "ArrowRight") go(i + 1);
      if (e.key === "ArrowLeft") go(i - 1);
    };
    addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [i, go]);
  return (
    <div className="wk2" onClick={(e) => e.target === e.currentTarget && go(null)}>
      <button className="wk2x" aria-label="Cerrar" onClick={() => go(null)}>
        ✕
      </button>
      <div className="wk2b">
        <div
          className="wk2m"
          onTouchStart={(e) => (sx.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (sx.current == null) return;
            const dx = e.changedTouches[0].clientX - sx.current;
            sx.current = null;
            if (Math.abs(dx) > 45) go(i + (dx < 0 ? 1 : -1));
          }}
        >
          {w.t === "v" ? <video key={w.url} src={w.url} autoPlay muted loop playsInline controls poster={w.po || undefined} /> : <img src={w.url} alt={w.caption || "Trabajo del studio"} />}
          {n > 1 && (
            <>
              <button className="wk2a l" aria-label="Anterior" onClick={() => go(i - 1)}>
                ‹
              </button>
              <button className="wk2a r" aria-label="Siguiente" onClick={() => go(i + 1)}>
                ›
              </button>
            </>
          )}
          <span className="wk2n">
            {(((i % n) + n) % n) + 1} / {n}
          </span>
        </div>
        <div className="wk2c">
          <div className="wk2t">
            <b>{w.caption || p?.name || "Resultado real del studio"}</b>
            {p ? (
              <small>
                {w.caption ? `${p.name} · ` : ""}
                <em>{p.price}</em>
                {p.dur ? ` · ${p.dur}` : ""}
              </small>
            ) : (
              <small>Elegí tu servicio y reservá online en minutos</small>
            )}
          </div>
          <a className="wk2r" href={p ? `/${slug}/s/${p.id}` : "#servicios"} onClick={() => !p && go(null)}>
            <IconCal size={20} />
            <span>{p ? "Reservar este servicio" : "Reservar turno"}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
