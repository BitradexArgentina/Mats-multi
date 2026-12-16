"use client";

import { useEffect, useRef, useState } from "react";

type Stats = { lum: number; busy: number };

/** Brillo promedio (0-1) y cuánto «ruido» tiene la imagen (0-1), en una miniatura de 48 px. */
function measure(src: string): Promise<Stats | null> {
  return new Promise((ok) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 48;
        c.height = Math.max(1, Math.round((48 * img.naturalHeight) / img.naturalWidth));
        const x = c.getContext("2d")!;
        x.drawImage(img, 0, 0, c.width, c.height);
        const d = x.getImageData(0, 0, c.width, c.height).data;
        let sum = 0, sq = 0, edge = 0, prev = 0;
        const n = d.length / 4;
        for (let i = 0; i < d.length; i += 4) {
          const l = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
          sum += l;
          sq += l * l;
          if (i) edge += Math.abs(l - prev);
          prev = l;
        }
        const lum = sum / n;
        const sd = Math.sqrt(Math.max(0, sq / n - lum * lum));
        ok({ lum, busy: Math.min(1, sd * 1.6 + (edge / n) * 3) });
      } catch {
        ok(null);
      }
    };
    img.onerror = () => ok(null);
    img.src = src;
  });
}

const val = (name: string) => (document.querySelector(`input[name="${name}"]`) as HTMLInputElement | null)?.value ?? "";

/**
 * Recomendación automática de fondo según el banner y la foto de fondo de ESTA tienda:
 * cuánto oscurecer la foto para que el banner resalte y todo se lea bien.
 */
export function BgAdvice({ light }: { light: boolean }) {
  const [tip, setTip] = useState<{ dim: number; lines: string[] } | null>(null);
  const [done, setDone] = useState(false);
  const last = useRef("");

  useEffect(() => {
    const run = async () => {
      const bg = val("bgImg"), cover = val("cover");
      const key = bg + "|" + cover;
      if (key === last.current) return;
      last.current = key;
      if (!bg) {
        setTip(null);
        return;
      }
      const [b, c] = await Promise.all([measure(bg), cover ? measure(cover) : Promise.resolve(null)]);
      if (!b) {
        setTip(null);
        return;
      }
      const lines: string[] = [];
      // Fondo claro o con mucho detalle: hay que oscurecer más para que se lean textos y botones.
      let dim = 72;
      if (b.busy > 0.55 || b.lum > 0.6) dim = 90;
      else if (b.busy > 0.4 || b.lum > 0.45) dim = 80;
      else if (b.busy < 0.2 && b.lum < 0.3) dim = 60;
      if (c && Math.abs(c.lum - b.lum) < 0.12 && b.busy > 0.35) {
        dim = Math.min(90, dim + 10);
        lines.push("Tu banner y tu foto de fondo son muy parecidos: oscurecemos más el fondo para que el banner resalte.");
      }
      if (b.busy > 0.55) lines.push("La foto de fondo tiene mucho detalle. Queda más prolija una textura lisa (mármol, tela, madera).");
      if (light && b.lum < 0.35) lines.push("Tu tienda está en modo claro y la foto es oscura: se va a ver lavada. Probá una foto clara.");
      if (!lines.length) lines.push("Tu banner y tu fondo combinan bien.");
      setTip({ dim, lines });
      setDone(false);
    };
    run();
    const t = setInterval(run, 1500);
    return () => clearInterval(t);
  }, [light]);

  if (!tip) return null;
  const sel = () => document.querySelector('select[name="bgDim"]') as HTMLSelectElement | null;
  return (
    <div className="space-y-1.5 rounded-xl border border-[var(--gold-line,var(--line))] bg-[var(--s1)] p-3 text-[13px] leading-snug">
      <b className="block">✨ Recomendación para tu tienda</b>
      {tip.lines.map((l) => (
        <p key={l} className="muted">
          {l}
        </p>
      ))}
      <p>
        Oscurecer la foto al <b>{tip.dim}%</b>.
      </p>
      <button
        type="button"
        className="btn btn-outline !min-h-9 !w-auto !px-3 text-[13px]"
        onClick={() => {
          const s = sel();
          if (s) {
            s.value = String(tip.dim);
            s.dispatchEvent(new Event("change", { bubbles: true }));
          }
          setDone(true);
        }}
      >
        {done ? "✓ Aplicada. Tocá Guardar" : "Usar la recomendación"}
      </button>
    </div>
  );
}
