"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import {
  dayKey,
  freeSlots,
  hm,
  longDay,
  zonedMs,
  type Busy,
} from "@/lib/slots";
import { fam, light, loadImg, rgba } from "./lu-cards";
import type { BookingConfig, Contact, StaffHours } from "@/types/db";
import { PALETTES } from "@/lib/themes";

/**
 * «Agenda para historias» igual a la de Luciana Moyano Studio: elegís profesional y día, y se arma una imagen
 * 1080×1920 con los horarios disponibles y los reservados (sin nombres de clientes), con el logo y el color de la tienda.
 */
type Pro = { id: string; name: string; hours: StaffHours | null };
type Svc = { duration: number; staff: string[] };
type Info = {
  slug: string;
  bizId: string;
  name: string;
  logo?: string | null;
  color: string;
  tz: string;
  config: BookingConfig;
  social?: Contact;
};

/** La red social de la tienda (Instagram primero) para mostrar abajo de la imagen, en vez de la dirección web. */
function socialOf(c?: Contact): { net: string; handle: string } | null {
  const pick: [keyof Contact, string][] = [
    ["instagram", "Instagram"],
    ["tiktok", "TikTok"],
    ["facebook", "Facebook"],
  ];
  for (const [k, net] of pick) {
    const h = String(c?.[k] || "")
      .trim()
      .replace(
        /^https?:\/\/(www\.|m\.)?(instagram|facebook|tiktok)\.com\//i,
        "",
      )
      .replace(/[/?#].*$/, "")
      .replace(/^@/, "");
    if (h) return { net, handle: k === "facebook" ? h : "@" + h };
  }
  return null;
}

/**
 * Logo integrado a la imagen: si tiene fondo (no transparente), se quita ese fondo con un corte suave
 * (los píxeles parecidos al color de las esquinas se vuelven transparentes) y se esfuman los bordes,
 * así no queda un recuadro pegado. Si lo que queda es muy oscuro, se le da un brillo para que se lea.
 */
function logoLayer(lg: HTMLImageElement, w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext("2d")!;
  g.drawImage(lg, 0, 0, c.width, c.height);
  let solid = false;
  let dim = false;
  let bright = false;
  try {
    const im = g.getImageData(0, 0, c.width, c.height);
    const d = im.data;
    const at = (X: number, Y: number) =>
      (Math.min(c.height - 1, Y) * c.width + Math.min(c.width - 1, X)) * 4;
    const cs = [
      at(1, 1),
      at(c.width - 2, 1),
      at(1, c.height - 2),
      at(c.width - 2, c.height - 2),
    ];
    solid = cs.filter((i) => d[i + 3] > 200).length >= 3;
    if (solid) {
      const bg = [0, 1, 2].map((k) => cs.reduce((t, i) => t + d[i + k], 0) / 4);
      let lum = 0;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) {
        const dist = Math.hypot(
          d[i] - bg[0],
          d[i + 1] - bg[1],
          d[i + 2] - bg[2],
        );
        const a = Math.max(0, Math.min(1, (dist - 28) / 70));
        d[i + 3] = Math.round(d[i + 3] * a);
        if (a > 0.6) {
          lum += (d[i] + d[i + 1] + d[i + 2]) / 3;
          n++;
        }
      }
      dim = n > 0 && lum / n < 70;
      bright = n > 0 && lum / n > 110;
      g.putImageData(im, 0, 0);
    }
  } catch {
    solid = true; // sin poder leer los píxeles, al menos esfumar los bordes
  }
  if (solid) {
    const f = Math.max(14, Math.min(c.width, c.height) * 0.12);
    g.globalCompositeOperation = "destination-in";
    const edge = (x0: number, y0: number, x1: number, y1: number) => {
      const q = g.createLinearGradient(x0, y0, x1, y1);
      q.addColorStop(0, "rgba(0,0,0,0)");
      q.addColorStop(1, "rgba(0,0,0,1)");
      g.fillStyle = q;
      g.fillRect(0, 0, c.width, c.height);
    };
    edge(0, 0, f, 0);
    edge(c.width, 0, c.width - f, 0);
    edge(0, 0, 0, f);
    edge(0, c.height, 0, c.height - f);
    g.globalCompositeOperation = "source-over";
  }
  if (!solid) {
    try {
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let lum = 0;
      let n = 0;
      for (let i = 0; i < d.length; i += 16)
        if (d[i + 3] > 150) {
          lum += (d[i] + d[i + 1] + d[i + 2]) / 3;
          n++;
        }
      dim = n > 0 && lum / n < 70;
      bright = n > 0 && lum / n > 110;
    } catch {}
  }
  return { c, dim, bright };
}

/** Los 5 diseños para elegir. Todos usan el color elegido (de la paleta o el de la marca). */
export const STORY_STYLES = [
  {
    key: "neon",
    label: "Neón",
    light: false,
    sw: true,
    frame: false,
    spark: false,
    pill: "neon",
  },
  {
    key: "metal",
    label: "Metalizado",
    light: false,
    sw: false,
    frame: true,
    spark: false,
    pill: "metal",
  },
  {
    key: "lineas",
    label: "Líneas finas",
    light: false,
    sw: false,
    frame: true,
    spark: false,
    pill: "line",
  },
  {
    key: "brillos",
    label: "Brillos",
    light: false,
    sw: false,
    frame: false,
    spark: true,
    pill: "glass",
  },
  {
    key: "claro",
    label: "Claro",
    light: true,
    sw: true,
    frame: false,
    spark: false,
    pill: "solid",
  },
] as const;
type Style = (typeof STORY_STYLES)[number];

function rr(
  x: CanvasRenderingContext2D,
  X: number,
  Y: number,
  w: number,
  h: number,
  r: number,
) {
  x.beginPath();
  x.moveTo(X + r, Y);
  x.arcTo(X + w, Y, X + w, Y + h, r);
  x.arcTo(X + w, Y + h, X, Y + h, r);
  x.arcTo(X, Y + h, X, Y, r);
  x.arcTo(X, Y, X + w, Y, r);
  x.closePath();
}

/** Horarios del día para un profesional: todos los que trabaja (th) y cuáles siguen libres (ok). */
function daySlots(
  info: Info,
  k: string,
  pro: Pro | null,
  svcs: Svc[],
  busy: Busy[],
) {
  const mine = svcs.filter(
    (s) => !pro || s.staff.includes(pro.id) || !s.staff.length,
  );
  const durs = [...new Set(mine.map((s) => s.duration))];
  const th = new Set<number>();
  const av = new Set<number>();
  for (const d of durs.length ? durs : [60]) {
    const base = {
      config: info.config,
      tz: info.tz,
      key: k,
      duration: d,
      staff: pro?.id ?? null,
      hours: pro?.hours ?? null,
    };
    freeSlots({ ...base, busy: [] }).forEach((m) => th.add(m));
    freeSlots({ ...base, busy }).forEach((m) => av.add(m));
  }
  return [...th].sort((a, b) => a - b).map((m) => ({ m, ok: av.has(m) }));
}

async function draw(
  info: Info,
  k: string,
  pro: Pro | null,
  many: boolean,
  S: { m: number; ok: boolean }[],
  col: string,
  V: Style,
) {
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1920;
  const x = c.getContext("2d")!;
  const W = 1080;
  const H = 1920;
  const ink = V.light ? "#2a2118" : "#fff";
  const soft = V.light ? "rgba(42,33,24,.7)" : "rgba(255,255,255,.75)";
  const gk = V.light ? 0.35 : V.pill === "line" ? 0.4 : 1;
  const P = fam("--font-head", "Poppins, system-ui, sans-serif");
  const SC = fam("--font-script", '"Segoe Script", cursive');
  const SR = fam("--font-display", "Georgia, serif");
  try {
    await Promise.race([
      Promise.all(
        [
          `120px ${SC}`,
          `700 60px ${P}`,
          `600 40px ${P}`,
          `500 30px ${P}`,
          `italic 600 60px ${SR}`,
        ].map((f) => document.fonts.load(f)),
      ),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
  } catch {}
  const lg = await loadImg(info.logo);
  const glow = (b: number, gc?: string) => {
    x.shadowColor = b ? gc || rgba(col, V.light ? 0.5 : 0.9) : "transparent";
    x.shadowBlur = (b || 0) * gk;
  };
  // Fondo
  x.fillStyle = V.light ? "#f7f2ea" : "#07060a";
  x.fillRect(0, 0, W, H);
  const rg = (cx: number, cy: number, r: number, cl: string) => {
    const q = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    q.addColorStop(0, cl);
    q.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = q;
    x.fillRect(0, 0, W, H);
  };
  if (V.spark) {
    rg(540, 520, 760, rgba(col, 0.38));
    rg(540, 1500, 700, rgba(col, 0.26));
    rg(0, 960, 500, rgba(col, 0.16));
    rg(1080, 960, 500, rgba(col, 0.16));
  } else if (V.pill === "line") {
    rg(540, 960, 1000, rgba(col, 0.12));
  } else {
    rg(540, 700, 900, rgba(col, V.light ? 0.16 : 0.22));
    rg(0, 0, 520, rgba(col, V.light ? 0.3 : 0.4));
    rg(1080, 1920, 700, rgba(col, V.light ? 0.3 : 0.4));
    rg(1080, 0, 420, rgba(col, V.light ? 0.2 : 0.28));
  }
  const swoosh = (pts: number[], wd: number, a: number) => {
    x.save();
    if (!V.light) x.globalCompositeOperation = "lighter";
    for (let i = 0; i < 4; i++) {
      x.beginPath();
      x.moveTo(pts[0], pts[1]);
      x.bezierCurveTo(
        pts[2],
        pts[3] + i * 8,
        pts[4],
        pts[5] + i * 10,
        pts[6],
        pts[7] + i * 6,
      );
      x.strokeStyle = i
        ? rgba(col, a * 0.35)
        : light(col, 0.75).replace("rgb", "rgba").replace(")", `,${a})`);
      x.lineWidth = wd * (i ? 3.5 : 1);
      glow(30);
      x.stroke();
    }
    x.restore();
    glow(0);
  };
  if (V.sw) {
    swoosh([-40, 260, 120, 90, 260, 30, 520, -20], 2.2, 0.9);
    swoosh([-40, 320, 160, 160, 300, 60, 600, 10], 1.4, 0.45);
    swoosh([1120, 1560, 960, 1760, 800, 1850, 560, 1960], 2.2, 0.9);
    swoosh([1120, 1640, 1000, 1800, 860, 1880, 640, 1990], 1.4, 0.45);
  }
  // Metal: degradé dorado con el color elegido (claro, medio, oscuro, claro).
  const metal = (x0: number, x1: number, y0 = 0, y1 = 0) => {
    const q = x.createLinearGradient(x0, y0, x1, y1);
    q.addColorStop(0, light(col, 0.55));
    q.addColorStop(0.35, col);
    q.addColorStop(0.55, light(col, 0.75));
    q.addColorStop(0.8, col);
    q.addColorStop(1, light(col, 0.4));
    return q;
  };
  if (V.frame) {
    x.strokeStyle = V.pill === "metal" ? metal(0, W, 0, H) : rgba(col, 0.8);
    x.lineWidth = 3;
    rr(x, 30, 30, W - 60, H - 60, 36);
    x.stroke();
    x.lineWidth = 1.2;
    rr(x, 46, 46, W - 92, H - 92, 28);
    x.stroke();
  }
  if (V.spark) {
    // Destellos fijos (siempre los mismos, para que la imagen no cambie sola).
    let sd = 7;
    const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    x.save();
    for (let i = 0; i < 130; i++) {
      const sx = rnd() * W;
      const sy = rnd() * H;
      const r = 1 + rnd() * 3.2;
      x.fillStyle =
        i % 3 ? rgba(col, 0.5 + rnd() * 0.5) : "rgba(255,255,255,.8)";
      x.shadowColor = rgba(col, 0.9);
      x.shadowBlur = 12;
      x.beginPath();
      x.arc(sx, sy, r, 0, 7);
      x.fill();
      if (r > 3.3) {
        x.strokeStyle = "rgba(255,255,255,.6)";
        x.lineWidth = 1.2;
        x.beginPath();
        x.moveTo(sx - r * 4, sy);
        x.lineTo(sx + r * 4, sy);
        x.moveTo(sx, sy - r * 4);
        x.lineTo(sx, sy + r * 4);
        x.stroke();
      }
    }
    x.restore();
  }
  /** Relleno de una pastilla según el diseño. Devuelve el color del texto. */
  const pill = (
    X: number,
    Y: number,
    w: number,
    h: number,
    r: number,
    ok: boolean,
    big = false,
  ) => {
    rr(x, X, Y, w, h, r);
    if (!ok) {
      if (V.light) {
        x.fillStyle = "#e7e1d8";
        x.fill();
        x.strokeStyle = "rgba(42,33,24,.15)";
      } else {
        const g = x.createLinearGradient(X, 0, X + w, 0);
        g.addColorStop(0, "#2a2a2e");
        g.addColorStop(1, "#1a1a1d");
        x.fillStyle = g;
        x.fill();
        x.strokeStyle = "rgba(255,255,255,.18)";
      }
      x.lineWidth = 2;
      x.stroke();
      return V.light ? "rgba(42,33,24,.55)" : "rgba(255,255,255,.72)";
    }
    if (V.pill === "metal") {
      x.fillStyle = metal(X, X + w, Y, Y + h);
      glow(big ? 26 : 14);
      x.fill();
      glow(0);
      x.strokeStyle = "rgba(255,255,255,.55)";
      x.lineWidth = 2;
      x.stroke();
      return "#1d160b";
    }
    if (V.pill === "line") {
      x.fillStyle = rgba(col, 0.08);
      x.fill();
      x.strokeStyle = col;
      x.lineWidth = big ? 3.5 : 2.4;
      x.stroke();
      return "#fff";
    }
    if (V.pill === "glass") {
      const g = x.createLinearGradient(X, Y, X, Y + h);
      g.addColorStop(0, rgba(col, 0.42));
      g.addColorStop(1, rgba(col, 0.12));
      x.fillStyle = g;
      glow(big ? 30 : 16);
      x.fill();
      glow(0);
      x.strokeStyle = light(col, 0.55);
      x.lineWidth = 2.4;
      x.stroke();
      return "#fff";
    }
    if (V.pill === "solid") {
      x.fillStyle = col;
      glow(big ? 20 : 10, rgba(col, 0.5));
      x.fill();
      glow(0);
      return "#fff";
    }
    const g = x.createLinearGradient(X, 0, X + w, 0);
    g.addColorStop(0, rgba(col, big ? 0.45 : 0.75));
    g.addColorStop(1, rgba(col, big ? 0.75 : 0.98));
    x.fillStyle = g;
    glow(big ? 40 : 22);
    x.fill();
    glow(0);
    x.strokeStyle = light(col, big ? 0.6 : 0.65);
    x.lineWidth = big ? 4 : 2.6;
    x.stroke();
    return "#fff";
  };
  // Logo (o el nombre de la tienda)
  let lb = 260;
  x.textAlign = "center";
  if (lg && lg.naturalWidth) {
    const k2 = Math.min(560 / lg.naturalWidth, 230 / lg.naturalHeight);
    const lw = lg.naturalWidth * k2;
    const lh = lg.naturalHeight * k2;
    const L = logoLayer(lg, lw, lh);
    x.save();
    if (L.dim && !V.light) {
      x.shadowColor = "rgba(255,255,255,.85)";
      x.shadowBlur = 18;
    } else if (L.bright && V.light) {
      // Logo claro sobre fondo claro: se pinta del color de las letras para que se lea.
      const t = L.c.getContext("2d")!;
      t.globalCompositeOperation = "source-in";
      t.fillStyle = ink;
      t.fillRect(0, 0, L.c.width, L.c.height);
    }
    x.drawImage(L.c, (W - lw) / 2, 50, lw, lh);
    x.restore();
    lb = 50 + lh;
  } else {
    let z = 86;
    x.font = `700 ${z}px ${SR}`;
    while (x.measureText(info.name).width > 900 && z > 40) {
      z -= 4;
      x.font = `700 ${z}px ${SR}`;
    }
    x.fillStyle = ink;
    glow(20);
    x.fillText(info.name, W / 2, 190);
    glow(0);
    lb = 220;
  }
  // Ícono de calendario
  const cal = (
    cx: number,
    cy: number,
    s: number,
    lw: number,
    cl: string,
    check: boolean,
  ) => {
    x.save();
    x.strokeStyle = cl;
    x.lineWidth = lw;
    x.lineJoin = "round";
    x.lineCap = "round";
    rr(x, cx - s / 2, cy - s * 0.42, s, s * 0.9, s * 0.16);
    x.stroke();
    x.beginPath();
    x.moveTo(cx - s / 2, cy - s * 0.12);
    x.lineTo(cx + s / 2, cy - s * 0.12);
    x.stroke();
    x.beginPath();
    x.moveTo(cx - s * 0.25, cy - s * 0.55);
    x.lineTo(cx - s * 0.25, cy - s * 0.32);
    x.moveTo(cx + s * 0.25, cy - s * 0.55);
    x.lineTo(cx + s * 0.25, cy - s * 0.32);
    x.stroke();
    if (check) {
      x.beginPath();
      x.moveTo(cx - s * 0.2, cy + s * 0.17);
      x.lineTo(cx - s * 0.04, cy + s * 0.31);
      x.lineTo(cx + s * 0.24, cy + s * 0.03);
      x.stroke();
    }
    x.restore();
  };
  // Título: ícono + «Agenda» y la pastilla «de Turnos»
  let az = 170;
  x.font = `${az}px ${SC}`;
  while (x.measureText("Agenda").width > 540 && az > 90) {
    az -= 6;
    x.font = `${az}px ${SC}`;
  }
  const mA = x.measureText("Agenda");
  const asc = mA.actualBoundingBoxAscent || az * 0.72;
  const des = mA.actualBoundingBoxDescent || az * 0.32;
  const aw = mA.width;
  const isz = Math.min(150, Math.max(110, asc * 0.95));
  const gx = (W - (isz + 34 + aw)) / 2;
  const icx = gx + isz / 2;
  const base = lb + 26 + asc;
  const icy = base - asc * 0.48;
  x.save();
  glow(40);
  x.fillStyle = rgba(col, 0.35);
  rr(x, icx - isz / 2 - 10, icy - isz * 0.55, isz + 20, isz * 1.05, 30);
  x.fill();
  glow(0);
  x.restore();
  x.save();
  glow(26);
  cal(icx, icy + isz * 0.03, isz, 8, light(col, 0.6), true);
  x.restore();
  cal(icx, icy + isz * 0.03, isz, 3.5, V.light ? col : "#fff", true);
  x.textAlign = "left";
  x.fillStyle =
    V.pill === "metal" ? metal(gx + isz + 34, gx + isz + 34 + aw) : ink;
  glow(22, rgba(col, 0.9));
  x.fillText("Agenda", gx + isz + 34, base);
  glow(0);
  x.textAlign = "center";
  x.font = `italic 600 70px ${SR}`;
  const tw2 = x.measureText("de Turnos").width;
  const pw2 = tw2 + 110;
  const pt = base + Math.max(des, 24) + 22;
  const px2 = (W - pw2) / 2;
  x.fillStyle = pill(px2, pt, pw2, 86, 43, true);
  x.fillText("de Turnos", W / 2, pt + 62);
  x.fillStyle = ink;
  // Fecha
  const fy = pt + 86 + 64;
  const dl = longDay(k).toUpperCase();
  x.font = `500 38px ${P}`;
  const dw = x.measureText(dl).width;
  const dx = W / 2 + 30;
  x.fillText(dl, dx, fy);
  cal(dx - dw / 2 - 44, fy - 14, 44, 3.5, ink, true);
  x.strokeStyle = soft;
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(75, fy - 13);
  x.lineTo(Math.max(90, dx - dw / 2 - 86), fy - 13);
  x.moveTo(Math.min(W - 90, dx + dw / 2 + 28), fy - 13);
  x.lineTo(W - 75, fy - 13);
  x.stroke();
  let y0 = fy + 40;
  if (pro && many) {
    x.font = `50px ${SC}`;
    x.fillStyle = V.light ? col : light(col, 0.8);
    x.fillText("con " + pro.name, W / 2, fy + 66);
    y0 = fy + 96;
  }
  const L = S.slice(0, 24);
  if (!L.length) {
    x.font = `500 40px ${P}`;
    x.fillStyle = soft;
    x.fillText("Este día no hay turnos", W / 2, y0 + 200);
  }
  const rows = Math.ceil(L.length / 2);
  const gap = 16;
  const top = y0 + 10;
  const bot = 1440;
  const pw = 462;
  const ph = Math.min(68, (bot - top - (rows - 1) * gap) / Math.max(1, rows));
  const lx = [65, 553];
  const clock = (cx: number, cy: number, r: number, cl: string) => {
    x.save();
    x.strokeStyle = cl;
    x.lineWidth = 3.4;
    x.beginPath();
    x.arc(cx, cy, r, 0, 7);
    x.stroke();
    x.beginPath();
    x.moveTo(cx, cy - r * 0.6);
    x.lineTo(cx, cy);
    x.lineTo(cx + r * 0.45, cy + r * 0.3);
    x.stroke();
    x.restore();
  };
  L.forEach((s, i) => {
    const cx = lx[i % 2];
    const cy = top + Math.floor(i / 2) * (ph + gap);
    const cl = pill(cx, cy, pw, ph, ph / 2, s.ok);
    const my = cy + ph / 2;
    clock(cx + 46, my, 17, cl);
    x.textAlign = "left";
    x.fillStyle = cl;
    x.font = `700 ${Math.round(ph * 0.58)}px ${P}`;
    x.fillText(hm(s.m), cx + 82, my + ph * 0.2);
    x.strokeStyle = cl;
    x.globalAlpha = 0.45;
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(cx + 250, my - ph * 0.26);
    x.lineTo(cx + 250, my + ph * 0.26);
    x.stroke();
    x.globalAlpha = 1;
    x.textAlign = "center";
    const lbl = s.ok ? "✅ Disponible" : "🔴 Reservado";
    let fz = Math.round(ph * 0.4);
    x.font = `600 ${fz}px ${P}`;
    while (x.measureText(lbl).width > 200 && fz > 16) {
      fz--;
      x.font = `600 ${fz}px ${P}`;
    }
    x.fillStyle = cl;
    x.fillText(lbl, cx + 356, my + ph * 0.14);
  });
  if (S.length > 24) {
    x.textAlign = "center";
    x.font = `400 28px ${P}`;
    x.fillStyle = soft;
    x.fillText("y más horarios en la página", W / 2, 1420);
  }
  // Botón «Reservá tu turno»
  const by = 1500;
  const bt = pill(160, by, 760, 130, 65, true, true);
  cal(268, by + 70, 72, 5, bt, true);
  x.textAlign = "left";
  x.fillStyle = bt;
  let bz = 60;
  x.font = `600 ${bz}px ${P}`;
  while (x.measureText("Reservá tu turno").width > 490 && bz > 36) {
    bz -= 2;
    x.font = `600 ${bz}px ${P}`;
  }
  x.fillText("Reservá tu turno", 325, by + 65 + bz * 0.36);
  x.strokeStyle = bt;
  x.lineWidth = 6;
  x.lineCap = "round";
  x.beginPath();
  x.moveTo(852, by + 45);
  x.lineTo(876, by + 65);
  x.lineTo(852, by + 85);
  x.stroke();
  // Red social de la tienda, abajo (sin la dirección web)
  const so = socialOf(info.social);
  if (so) {
    x.textAlign = "center";
    x.font = `500 28px ${P}`;
    x.fillStyle = soft;
    x.fillText(`Seguinos en ${so.net}`, W / 2, 1700);
    x.font = `700 40px ${P}`;
    x.fillStyle = ink;
    glow(16);
    x.fillText(so.handle, W / 2, 1752);
    glow(0);
  }
  return c;
}

export function AgendaStory(info: Info & { className?: string }) {
  const [open, setOpen] = useState(false);
  const [pros, setPros] = useState<Pro[]>([]);
  const [svcs, setSvcs] = useState<Svc[]>([]);
  const [pro, setPro] = useState<string>("");
  const [day, setDay] = useState(() => dayKey(Date.now(), info.tz));
  const [img, setImg] = useState<HTMLCanvasElement | null>(null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [opts] = useState(() =>
    Array.from({ length: 7 }, (_, i) =>
      dayKey(Date.now() + i * 864e5, info.tz),
    ),
  );
  const [slots, setSlots] = useState<{ m: number; ok: boolean }[] | null>(null);
  // Color y diseño elegidos (se recuerdan en este dispositivo para la próxima vez).
  const mem = `mm-story-${info.bizId}`;
  const [col, setCol] = useState<string>(() => {
    try {
      return JSON.parse(localStorage.getItem(mem) || "{}").c || info.color;
    } catch {
      return info.color;
    }
  });
  const [sty, setSty] = useState<string>(() => {
    try {
      return JSON.parse(localStorage.getItem(mem) || "{}").s || "neon";
    } catch {
      return "neon";
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(mem, JSON.stringify({ c: col, s: sty }));
    } catch {}
  }, [mem, col, sty]);

  // Datos base (profesionales y servicios) al abrir.
  useEffect(() => {
    if (!open || pros.length) return;
    const sb = createClient();
    Promise.all([
      sb
        .from("staff")
        .select("id,name,hours,active")
        .eq("business_id", info.bizId)
        .eq("active", true)
        .order("sort")
        .order("created_at"),
      sb
        .from("items")
        .select("duration_min,staff_id,staff_more,kind,price,active")
        .eq("business_id", info.bizId)
        .eq("active", true)
        .eq("kind", "service"),
    ]).then(([st, it]) => {
      const ps = ((st.data ?? []) as Pro[]).map((p) => ({
        id: p.id,
        name: p.name,
        hours: p.hours,
      }));
      setPros(ps);
      setPro((cur) => cur || ps[0]?.id || "");
      setSvcs(
        (it.data ?? [])
          .filter((i) => Number(i.price) > 0)
          .map((i) => ({
            duration: Number(i.duration_min) || 60,
            staff: [
              i.staff_id,
              ...((i.staff_more as string[] | null) ?? []),
            ].filter(Boolean) as string[],
          })),
      );
    });
  }, [open, pros.length, info.bizId]);

  // Imagen del día y profesional elegidos, con los turnos reales.
  useEffect(() => {
    if (!open || !pros.length) return;
    let off = false;
    const t = setTimeout(async () => {
      setBusy(true);
      const sb = createClient();
      const from = new Date(zonedMs(day, 0, info.tz)).toISOString();
      const to = new Date(zonedMs(day, 24 * 60, info.tz)).toISOString();
      const { data } = await sb
        .from("bookings")
        .select("starts_at,ends_at,staff_id,status")
        .eq("business_id", info.bizId)
        .gte("ends_at", from)
        .lt("starts_at", to)
        .in("status", ["pendiente", "reservado", "bloqueado"]);
      const bz: Busy[] = (data ?? []).map((b) => ({
        s: Date.parse(b.starts_at),
        e: Date.parse(b.ends_at),
        staff: b.staff_id,
      }));
      const p = pros.find((x) => x.id === pro) ?? pros[0] ?? null;
      if (!off) setSlots(daySlots(info, day, p, svcs, bz));
    }, 0);
    return () => {
      off = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, day, pro, pros, svcs]);

  // Dibujo: cambia al instante con el color o el diseño, sin volver a pedir los turnos.
  useEffect(() => {
    if (!open || !slots) return;
    let off = false;
    const t = setTimeout(async () => {
      setBusy(true);
      const p = pros.find((x) => x.id === pro) ?? pros[0] ?? null;
      const V = STORY_STYLES.find((v) => v.key === sty) ?? STORY_STYLES[0];
      const c = await draw(
        info,
        day,
        p,
        pros.length > 1,
        slots,
        /^#[0-9a-f]{6}$/i.test(col) ? col : info.color,
        V,
      );
      if (off) return;
      c.style.cssText =
        "width:100%;height:auto;display:block;border-radius:14px";
      setImg(c);
      setBusy(false);
    }, 0);
    return () => {
      off = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots, col, sty]);

  useEffect(() => {
    const el = box.current;
    if (!el || !img) return;
    el.replaceChildren(img);
  }, [img]);

  const name = () =>
    `Agenda ${pros.length > 1 ? (pros.find((x) => x.id === pro)?.name ?? "") + " " : ""}${day}.jpg`;
  // La imagen lista como archivo apenas se dibuja: así «Descargar» y «Compartir» funcionan al primer toque
  // (el celular solo deja compartir si se llama en el mismo toque, sin esperas en el medio).
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    if (!img) return;
    let off = false;
    img.toBlob(
      (b) => {
        if (!off && b) setFile(new File([b], name(), { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.95,
    );
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img]);
  const [msg, setMsg] = useState("");
  const canShareFiles = (f: File | null) => {
    try {
      return Boolean(f && typeof navigator !== "undefined" && navigator.canShare?.({ files: [f] }));
    } catch {
      return false;
    }
  };
  function download(f: File) {
    const u = URL.createObjectURL(f);
    const a = document.createElement("a");
    a.href = u;
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  }
  function save() {
    if (!file) return;
    setMsg("");
    // iPhone y iPad no guardan descargas en Fotos: se abre «Compartir» y ahí se toca «Guardar imagen».
    if (/iPhone|iPad|iPod/i.test(navigator.userAgent) && canShareFiles(file)) {
      navigator.share({ files: [file] }).catch((e) => {
        if ((e as Error)?.name !== "AbortError") download(file);
      });
      return;
    }
    download(file);
    setMsg("✓ Imagen descargada. La encontrás en Descargas o en la galería de tu celular.");
  }
  function share() {
    if (!file) return;
    setMsg("");
    if (!canShareFiles(file)) {
      download(file);
      setMsg("Tu navegador no deja compartir directo: la descargamos para que la subas a tu historia.");
      return;
    }
    navigator.share({ files: [file] }).catch((e) => {
      if ((e as Error)?.name !== "AbortError") setMsg("No se pudo compartir. Probá con «Descargar».");
    });
  }
  const chip = (on: boolean) =>
    `shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-semibold ${on ? "border-transparent [background:var(--metal)] text-[#17130b]" : "border-[var(--line)]"}`;
  const short = (k: string, i: number) =>
    i === 0
      ? "Hoy"
      : i === 1
        ? "Mañana"
        : longDay(k).split(" ").slice(0, 2).join(" ");

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          info.className ??
          "flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--gold-line)] px-3 py-2.5 text-[13.5px] font-semibold"
        }
      >
        📸 Descargar agenda para historias
      </button>
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[200] overflow-y-auto overscroll-contain bg-black/85 p-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)]"
            onClick={(e) => e.target === e.currentTarget && setOpen(false)}
          >
            <div className="card mx-auto max-w-md space-y-3 p-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="chip !h-9 !px-3 text-[13px]"
                >
                  ← Volver
                </button>
                <b>📸 Agenda para historias</b>
              </div>
              <p className="muted text-[12.5px]">
                Una imagen lista para compartir con los horarios libres y los
                reservados del día (sin nombres de clientes).
              </p>
              {pros.length > 1 && (
                <>
                  <p className="eyebrow">¿De quién es la agenda?</p>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {pros.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPro(p.id)}
                        className={chip(p.id === pro)}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <p className="eyebrow">Día</p>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {opts.map((k, i) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setDay(k)}
                    className={chip(k === day)}
                  >
                    {short(k, i)}
                  </button>
                ))}
              </div>
              <p className="eyebrow">Diseño</p>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {STORY_STYLES.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => setSty(v.key)}
                    className={chip(v.key === sty)}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
              <p className="eyebrow">Color</p>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: "marca", label: "Color de mi marca", c: info.color },
                  ...PALETTES.filter(
                    (o) => o.c.toLowerCase() !== info.color.toLowerCase(),
                  ),
                ].map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    title={o.label}
                    aria-label={o.label}
                    onClick={() => setCol(o.c)}
                    className={`h-9 w-9 rounded-full border-2 ${col.toLowerCase() === o.c.toLowerCase() ? "border-white ring-2 ring-[var(--brand)]" : "border-white/15"}`}
                    style={{ background: o.c }}
                  />
                ))}
              </div>
              <div ref={box} className={busy ? "opacity-60" : ""}>
                <p className="muted py-10 text-center text-sm">
                  Armando la imagen con los turnos reales…
                </p>
              </div>
              <div className="sticky bottom-0 -mx-4 -mb-4 grid grid-cols-2 gap-2 rounded-b-[inherit] border-t border-[var(--hair)] bg-black/85 p-3 backdrop-blur">
                <button
                  type="button"
                  onClick={save}
                  disabled={!file}
                  className="btn btn-primary !min-h-11"
                >
                  ⬇️ Descargar
                </button>
                <button
                  type="button"
                  onClick={share}
                  disabled={!file}
                  className="btn btn-outline !min-h-11"
                >
                  📤 Compartir
                </button>
                {msg && <p className="col-span-2 text-center text-[12px] text-[var(--soft)]">{msg}</p>}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
