/**
 * Logos y banners de marca dibujados en el navegador (canvas), sin servicios pagos.
 * Estética «de agencia»: dorado metalizado a partir del color del negocio, emblema del rubro,
 * ornamentos finos y tipografías de la web. Todo se exporta como WebP liviano.
 */

export const LOGO_STYLES = [
  { key: "lujo", label: "Lujo" },
  { key: "escudo", label: "Escudo" },
  { key: "firma", label: "Firma dorada" },
  { key: "monograma", label: "Monograma" },
  { key: "laurel", label: "Laurel" },
  { key: "deco", label: "Art déco" },
  { key: "moderna", label: "Moderna" },
  { key: "editorial", label: "Editorial" },
] as const;
export type LogoStyle = (typeof LOGO_STYLES)[number]["key"];

export const BANNER_STYLES = [
  { key: "centro", label: "Centrado" },
  { key: "lateral", label: "Lateral" },
  { key: "marco", label: "Con marco" },
] as const;
export type BannerStyle = (typeof BANNER_STYLES)[number]["key"];

/** Emblema y frase corta según el rubro elegido en el asistente. */
const RUBRO_ART: Record<string, { icon: Icon; tag: string }> = {
  demo: { icon: "ojo", tag: "CEJAS · PESTAÑAS · UÑAS" },
  "aura-estetica": { icon: "brillo", tag: "ESTÉTICA & BIENESTAR" },
  "fox-barber": { icon: "tijera", tag: "BARBER CLUB" },
  "clinica-vitalis": { icon: "diente", tag: "SALUD & SONRISAS" },
  "lingua-idiomas": { icon: "libro", tag: "IDIOMAS & CLASES" },
  "bloom-yoga": { icon: "loto", tag: "YOGA · PILATES · BIENESTAR" },
};
type Icon = "ojo" | "brillo" | "tijera" | "diente" | "libro" | "loto";
export const artOf = (rubro?: string) => RUBRO_ART[rubro ?? ""] ?? { icon: "brillo" as Icon, tag: "RESERVÁ ONLINE" };

/* ---------- utilidades ---------- */

function fam(v: string, fb: string) {
  if (typeof document === "undefined") return fb;
  const f = getComputedStyle(document.body).getPropertyValue(v).trim();
  return f ? `${f}, ${fb}` : fb;
}
export const FONT_VARS = ["--font-display", "--font-script", "--font-montserrat", "--font-bodoni", "--font-head"];

export const initials = (n: string) =>
  n
    .split(/\s+/)
    .filter((w) => /^[\p{L}\d]/u.test(w) && !/^(de|del|la|el|los|las|y|&|studio|estudio)$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || (n.trim()[0]?.toUpperCase() ?? "M");

function hex(c: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(c.trim());
  const n = parseInt(m ? m[1] : "d4aa55", 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(c: string, to: [number, number, number], k: number) {
  const [r, g, b] = hex(c);
  return `rgb(${Math.round(r + (to[0] - r) * k)},${Math.round(g + (to[1] - g) * k)},${Math.round(b + (to[2] - b) * k)})`;
}
const light = (c: string, k: number) => mix(c, [255, 255, 255], k);
const dark = (c: string, k: number) => mix(c, [0, 0, 0], k);

/** Degradé metalizado (como lámina dorada) entre y0 e y1. */
function foil(ctx: CanvasRenderingContext2D, color: string, y0: number, y1: number) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, light(color, 0.55));
  g.addColorStop(0.32, color);
  g.addColorStop(0.5, dark(color, 0.28));
  g.addColorStop(0.62, light(color, 0.35));
  g.addColorStop(1, dark(color, 0.12));
  return g;
}

function spacedWidth(ctx: CanvasRenderingContext2D, t: string, sp: number) {
  return [...t].reduce((a, ch) => a + ctx.measureText(ch).width + sp, -sp);
}
function spaced(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, sp: number, align: "center" | "left" = "center") {
  const w = spacedWidth(ctx, t, sp);
  let cx = align === "center" ? x - w / 2 : x;
  const a = ctx.textAlign;
  ctx.textAlign = "left";
  for (const ch of t) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + sp;
  }
  ctx.textAlign = a;
  return w;
}
function fit(ctx: CanvasRenderingContext2D, font: (px: number) => string, t: string, max: number, start: number, sp = 0) {
  let px = start;
  for (; px > 14; px -= 2) {
    ctx.font = font(px);
    if ((sp ? spacedWidth(ctx, t, sp * px) : ctx.measureText(t).width) <= max) break;
  }
  return px;
}

/** Texto en arco (para el escudo). */
function arcText(ctx: CanvasRenderingContext2D, t: string, cx: number, cy: number, r: number, top: boolean, sp: number) {
  const chars = [...t];
  const widths = chars.map((ch) => ctx.measureText(ch).width + sp);
  const total = widths.reduce((a, b) => a + b, -sp);
  let ang = (top ? -Math.PI / 2 : Math.PI / 2) + ((top ? -1 : 1) * total) / 2 / r;
  ctx.save();
  ctx.textAlign = "center";
  for (let i = 0; i < chars.length; i++) {
    const step = widths[i] / r;
    const a = ang + ((top ? 1 : -1) * (widths[i] - sp)) / 2 / r;
    ctx.save();
    ctx.translate(cx + r * Math.cos(a), cy + r * Math.sin(a));
    ctx.rotate(a + (top ? Math.PI / 2 : -Math.PI / 2));
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
    ang += (top ? 1 : -1) * step;
  }
  ctx.restore();
}

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s, y);
  ctx.lineTo(x, y + s);
  ctx.lineTo(x - s, y);
  ctx.closePath();
  ctx.fill();
}
/** Línea fina — rombo — línea fina. */
function rule(ctx: CanvasRenderingContext2D, cx: number, y: number, half: number, gap = 22, lw = 3) {
  ctx.fillRect(cx - half, y - lw / 2, half - gap, lw);
  ctx.fillRect(cx + gap, y - lw / 2, half - gap, lw);
  diamond(ctx, cx, y, gap * 0.42);
}

/* ---------- emblemas del rubro (trazo fino, centrados en x,y, tamaño s) ---------- */

export function drawIcon(ctx: CanvasRenderingContext2D, icon: Icon, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 100, s / 100);
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (icon === "ojo") {
    ctx.moveTo(-44, 6);
    ctx.quadraticCurveTo(0, -36, 44, 6);
    ctx.quadraticCurveTo(0, 38, -44, 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 6, 13, 0, Math.PI * 2);
    ctx.fill();
    for (const [a, b, c, d] of [
      [-30, -6, -40, -22],
      [-15, -13, -20, -32],
      [0, -15, 0, -36],
      [15, -13, 20, -32],
      [30, -6, 40, -22],
    ]) {
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(c, d);
      ctx.stroke();
    }
  } else if (icon === "tijera") {
    ctx.arc(-20, 28, 13, 0, Math.PI * 2);
    ctx.moveTo(33, 28);
    ctx.arc(20, 28, 13, 0, Math.PI * 2);
    ctx.moveTo(-11, 18);
    ctx.lineTo(26, -44);
    ctx.moveTo(11, 18);
    ctx.lineTo(-26, -44);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -8, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === "diente") {
    ctx.moveTo(-30, -36);
    ctx.bezierCurveTo(-48, -36, -50, -6, -38, 10);
    ctx.bezierCurveTo(-30, 22, -30, 44, -20, 44);
    ctx.bezierCurveTo(-8, 44, -10, 14, 0, 14);
    ctx.bezierCurveTo(10, 14, 8, 44, 20, 44);
    ctx.bezierCurveTo(30, 44, 30, 22, 38, 10);
    ctx.bezierCurveTo(50, -6, 48, -36, 30, -36);
    ctx.bezierCurveTo(18, -36, 12, -30, 0, -30);
    ctx.bezierCurveTo(-12, -30, -18, -36, -30, -36);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-26, -20);
    ctx.quadraticCurveTo(-30, -6, -24, 2);
    ctx.stroke();
  } else if (icon === "libro") {
    ctx.moveTo(0, -24);
    ctx.quadraticCurveTo(-22, -38, -46, -30);
    ctx.lineTo(-46, 30);
    ctx.quadraticCurveTo(-22, 22, 0, 36);
    ctx.quadraticCurveTo(22, 22, 46, 30);
    ctx.lineTo(46, -30);
    ctx.quadraticCurveTo(22, -38, 0, -24);
    ctx.lineTo(0, 36);
    ctx.stroke();
    ctx.beginPath();
    for (const yy of [-14, -2, 10]) {
      ctx.moveTo(-34, yy - 2);
      ctx.quadraticCurveTo(-20, yy - 7, -10, yy - 1);
      ctx.moveTo(34, yy - 2);
      ctx.quadraticCurveTo(20, yy - 7, 10, yy - 1);
    }
    ctx.lineWidth = 3.5;
    ctx.stroke();
  } else if (icon === "loto") {
    ctx.moveTo(0, 30);
    ctx.bezierCurveTo(-16, 10, -16, -20, 0, -42);
    ctx.bezierCurveTo(16, -20, 16, 10, 0, 30);
    ctx.moveTo(0, 30);
    ctx.bezierCurveTo(-30, 26, -46, 4, -44, -18);
    ctx.bezierCurveTo(-26, -14, -10, 0, 0, 30);
    ctx.moveTo(0, 30);
    ctx.bezierCurveTo(30, 26, 46, 4, 44, -18);
    ctx.bezierCurveTo(26, -14, 10, 0, 0, 30);
    ctx.moveTo(-46, 40);
    ctx.quadraticCurveTo(0, 30, 46, 40);
    ctx.stroke();
  } else {
    // Brillo: estrella de 4 puntas + 2 chispas.
    const star = (cx: number, cy: number, r: number) => {
      ctx.moveTo(cx, cy - r);
      ctx.quadraticCurveTo(cx + r * 0.16, cy - r * 0.16, cx + r, cy);
      ctx.quadraticCurveTo(cx + r * 0.16, cy + r * 0.16, cx, cy + r);
      ctx.quadraticCurveTo(cx - r * 0.16, cy + r * 0.16, cx - r, cy);
      ctx.quadraticCurveTo(cx - r * 0.16, cy - r * 0.16, cx, cy - r);
      ctx.closePath();
    };
    star(-6, 6, 40);
    star(32, -30, 14);
    star(34, 30, 9);
    ctx.fill();
  }
  ctx.restore();
}

/** Corona de laurel abierta arriba, centrada en (cx, cy), radio r. */
function laurel(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.lineWidth = r * 0.035;
    ctx.beginPath();
    ctx.arc(cx, cy, r, side < 0 ? Math.PI * 0.62 : Math.PI * 0.38, side < 0 ? Math.PI * 1.32 : -Math.PI * 0.32, side > 0);
    ctx.stroke();
    const len = r * 0.22;
    for (let i = 0; i < 9; i++) {
      const a = side < 0 ? Math.PI * (0.68 + i * 0.075) : Math.PI * (0.32 - i * 0.075);
      const px = cx + r * Math.cos(a);
      const py = cy + r * Math.sin(a);
      const dir = side < 0 ? a + Math.PI / 2 : a - Math.PI / 2;
      for (const k of [-1, 1]) {
        const ang = dir + k * 0.62;
        ctx.beginPath();
        ctx.ellipse(px + Math.cos(ang) * len * 0.5, py + Math.sin(ang) * len * 0.5, len * 0.5, len * 0.17, ang, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Hoja de la punta.
    const at = side < 0 ? Math.PI * 1.34 : -Math.PI * 0.34;
    const dt = side < 0 ? at + Math.PI / 2 : at - Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(cx + r * Math.cos(at) + Math.cos(dt) * len * 0.45, cy + r * Math.sin(at) + Math.sin(dt) * len * 0.45, len * 0.5, len * 0.17, dt, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/* ---------- logos ---------- */

/** Dibuja un logo transparente y lo recorta a su contenido. */
export function drawLogo(style: LogoStyle, name: string, color: string, rubro?: string) {
  const c = document.createElement("canvas");
  c.width = 1400;
  c.height = 1000;
  const ctx = c.getContext("2d")!;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const t = name.trim() || "Tu negocio";
  const up = t.toUpperCase();
  const art = artOf(rubro);
  const disp = fam("--font-display", "Georgia, serif");
  const script = fam("--font-script", "cursive");
  const mont = fam("--font-montserrat", "sans-serif");
  const bod = fam("--font-bodoni", "serif");
  const cx = 700;
  const W = 1240;
  const paint = (y0: number, y1: number) => {
    const g = foil(ctx, color, y0, y1);
    ctx.fillStyle = g;
    ctx.strokeStyle = g;
  };

  if (style === "lujo") {
    paint(120, 300);
    drawIcon(ctx, art.icon, cx, 210, 170);
    const px = fit(ctx, (p) => `700 ${p}px ${disp}`, up, W, 150, 0.14);
    paint(440 - px / 2, 440 + px / 2);
    ctx.font = `700 ${px}px ${disp}`;
    spaced(ctx, up, cx, 440, px * 0.14);
    paint(520, 640);
    rule(ctx, cx, 545, Math.min(520, spacedWidth(ctx, up, px * 0.14) / 2));
    ctx.font = `600 40px ${mont}`;
    const tpx = fit(ctx, (p) => `600 ${p}px ${mont}`, art.tag, W - 200, 40, 0.42);
    ctx.font = `600 ${tpx}px ${mont}`;
    spaced(ctx, art.tag, cx, 610, tpx * 0.42);
  } else if (style === "escudo") {
    const cy = 500;
    paint(cy - 400, cy + 400);
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, 380, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 352, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 232, 0, Math.PI * 2);
    ctx.stroke();
    const px = fit(ctx, (p) => `700 ${p}px ${mont}`, up, 920, 64, 0.16);
    ctx.font = `700 ${px}px ${mont}`;
    arcText(ctx, up, cx, cy, 292, true, px * 0.16);
    ctx.font = `600 34px ${mont}`;
    arcText(ctx, art.tag.length > 26 ? "RESERVÁ ONLINE" : art.tag, cx, cy, 300, false, 10);
    diamond(ctx, cx - 300, cy, 10);
    diamond(ctx, cx + 300, cy, 10);
    drawIcon(ctx, art.icon, cx, cy - 40, 170);
    ctx.font = `700 70px ${bod}`;
    ctx.fillText(initials(t), cx, cy + 120);
  } else if (style === "firma") {
    const px = fit(ctx, (p) => `400 ${p}px ${script}`, t, W, 250);
    paint(400 - px * 0.6, 400 + px * 0.5);
    ctx.font = `400 ${px}px ${script}`;
    ctx.fillText(t, cx, 400);
    const w = Math.min(W, ctx.measureText(t).width);
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.42, 400 + px * 0.5);
    ctx.bezierCurveTo(cx - w * 0.1, 400 + px * 0.62, cx + w * 0.2, 400 + px * 0.38, cx + w * 0.48, 400 + px * 0.46);
    ctx.stroke();
    paint(560, 640);
    const tpx = fit(ctx, (p) => `600 ${p}px ${mont}`, art.tag, W - 200, 36, 0.45);
    ctx.font = `600 ${tpx}px ${mont}`;
    spaced(ctx, art.tag, cx, 400 + px * 0.5 + 90, tpx * 0.45);
  } else if (style === "monograma") {
    const cy = 330;
    paint(cy - 250, cy + 250);
    ctx.lineWidth = 10;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-170, -170, 340, 340);
    ctx.lineWidth = 3;
    ctx.strokeRect(-150, -150, 300, 300);
    ctx.restore();
    const ini = initials(t);
    ctx.font = `700 ${ini.length > 1 ? 170 : 210}px ${bod}`;
    ctx.fillText(ini, cx, cy + 10);
    const px = fit(ctx, (p) => `600 ${p}px ${mont}`, up, W, 72, 0.3);
    paint(680 - px, 680 + px);
    ctx.font = `600 ${px}px ${mont}`;
    spaced(ctx, up, cx, 680, px * 0.3);
    paint(740, 800);
    rule(ctx, cx, 760, 160, 16, 3);
  } else if (style === "laurel") {
    const cy = 320;
    paint(cy - 230, cy + 230);
    laurel(ctx, cx, cy, 210);
    drawIcon(ctx, art.icon, cx, cy - 70, 90);
    ctx.font = `700 150px ${bod}`;
    ctx.fillText(initials(t), cx, cy + 50);
    const px = fit(ctx, (p) => `700 ${p}px ${disp}`, up, W, 100, 0.12);
    paint(640 - px / 2, 640 + px / 2);
    ctx.font = `700 ${px}px ${disp}`;
    spaced(ctx, up, cx, 640, px * 0.12);
    paint(700, 780);
    const tpx = fit(ctx, (p) => `600 ${p}px ${mont}`, art.tag, W - 300, 34, 0.42);
    ctx.font = `600 ${tpx}px ${mont}`;
    spaced(ctx, art.tag, cx, 730, tpx * 0.42);
  } else if (style === "deco") {
    const px = fit(ctx, (p) => `700 ${p}px ${disp}`, up, 1020, 130, 0.1);
    ctx.font = `700 ${px}px ${disp}`;
    const w = spacedWidth(ctx, up, px * 0.1);
    const bw = w + 160;
    const bh = px + 150;
    const x = cx - bw / 2;
    const y = 470 - bh / 2;
    paint(y - 160, y + bh);
    // Rayos de sol arriba.
    ctx.lineWidth = 4;
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI + (Math.PI * i) / 12;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 60, y + Math.sin(a) * 60);
      ctx.lineTo(cx + Math.cos(a) * (i % 2 ? 120 : 160), y + Math.sin(a) * (i % 2 ? 120 : 160));
      ctx.stroke();
    }
    ctx.lineWidth = 8;
    ctx.beginPath();
    const k = 34;
    ctx.moveTo(x + k, y);
    ctx.lineTo(x + bw - k, y);
    ctx.lineTo(x + bw, y + k);
    ctx.lineTo(x + bw, y + bh - k);
    ctx.lineTo(x + bw - k, y + bh);
    ctx.lineTo(x + k, y + bh);
    ctx.lineTo(x, y + bh - k);
    ctx.lineTo(x, y + k);
    ctx.closePath();
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 18, y + 18, bw - 36, bh - 36);
    ctx.font = `700 ${px}px ${disp}`;
    spaced(ctx, up, cx, 470, px * 0.1);
    const tpx = fit(ctx, (p) => `600 ${p}px ${mont}`, art.tag, bw - 40, 32, 0.4);
    ctx.font = `600 ${tpx}px ${mont}`;
    spaced(ctx, art.tag, cx, y + bh + 60, tpx * 0.4);
  } else if (style === "moderna") {
    // Ícono en cuadrado redondeado + nombre al costado.
    const s = 260;
    const px0 = fit(ctx, (p) => `800 ${p}px ${mont}`, up, 860, 120, 0.02);
    ctx.font = `800 ${px0}px ${mont}`;
    const w = Math.max(spacedWidth(ctx, up, px0 * 0.02), 300);
    const total = s + 50 + w;
    const x0 = cx - total / 2;
    const g = ctx.createLinearGradient(x0, 370, x0 + s, 370 + s);
    g.addColorStop(0, light(color, 0.35));
    g.addColorStop(1, dark(color, 0.3));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x0, 500 - s / 2, s, s, 64);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#ffffff";
    drawIcon(ctx, art.icon, x0 + s / 2, 500, 150);
    paint(500 - px0, 500 + px0);
    ctx.font = `800 ${px0}px ${mont}`;
    spaced(ctx, up, x0 + s + 50, 470, px0 * 0.02, "left");
    const tpx = Math.min(36, px0 * 0.36);
    ctx.font = `600 ${tpx}px ${mont}`;
    ctx.fillStyle = light(color, 0.2);
    spaced(ctx, art.tag, x0 + s + 54, 470 + px0 * 0.62 + 10, tpx * 0.36, "left");
  } else {
    // Editorial: Bodoni grande entre filetes finos.
    const px = fit(ctx, (p) => `700 ${p}px ${bod}`, t, W - 60, 190);
    paint(440 - px / 2, 440 + px / 2);
    ctx.font = `700 ${px}px ${bod}`;
    const w = ctx.measureText(t).width;
    ctx.fillText(t, cx, 440);
    ctx.fillRect(cx - w / 2, 440 - px * 0.78, w, 3);
    ctx.fillRect(cx - w / 2, 440 - px * 0.78 - 12, w, 8);
    ctx.fillRect(cx - w / 2, 440 + px * 0.66, w, 3);
    ctx.font = `600 34px ${mont}`;
    const y = new Date().getFullYear();
    spaced(ctx, `${art.tag.split(" ")[0]} · EST. ${y}`, cx, 440 + px * 0.66 + 60, 12);
  }
  return trim(c);
}

/** Recorta los bordes transparentes (así el logo se ve grande en la tienda). */
export function trim(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d")!;
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  let x0 = width,
    y0 = height,
    x1 = 0,
    y1 = 0;
  for (let y = 0; y < height; y += 2)
    for (let x = 0; x < width; x += 2)
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 <= x0 || y1 <= y0) return c;
  const pad = 20;
  const out = document.createElement("canvas");
  out.width = Math.min(width, x1 - x0 + pad * 2);
  out.height = Math.min(height, y1 - y0 + pad * 2);
  out.getContext("2d")!.drawImage(c, x0 - pad, y0 - pad, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/* ---------- banners ---------- */

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((ok, ko) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => ok(i);
    i.onerror = ko;
    i.src = src;
  });

/** Banner 1600 × 900 con la foto, el nombre en dorado y el llamado a reservar. */
export async function drawBanner(src: string, name: string, withName: boolean, opts: { style?: BannerStyle; color?: string; rubro?: string } = {}) {
  const style = opts.style ?? "centro";
  const color = opts.color ?? "#d4aa55";
  const art = artOf(opts.rubro);
  const c = document.createElement("canvas");
  c.width = 1600;
  c.height = 900;
  const ctx = c.getContext("2d")!;
  const img = await loadImg(src);
  const k = Math.max(c.width / img.width, c.height / img.height);
  const w = img.width * k;
  const h = img.height * k;
  // En «Lateral» la foto se corre a la derecha para dejar lugar al texto.
  ctx.drawImage(img, style === "lateral" ? c.width - w + (w - c.width) * 0.25 : (c.width - w) / 2, (c.height - h) / 2, w, h);
  if (!withName) return c;

  const disp = fam("--font-display", "Georgia, serif");
  const mont = fam("--font-montserrat", "sans-serif");
  const t = name.trim() || "Tu negocio";
  ctx.textBaseline = "middle";

  if (style === "lateral") {
    const g = ctx.createLinearGradient(0, 0, 1100, 0);
    g.addColorStop(0, "rgba(8,7,6,.92)");
    g.addColorStop(0.55, "rgba(8,7,6,.7)");
    g.addColorStop(1, "rgba(8,7,6,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.textAlign = "left";
    const x = 120;
    ctx.fillStyle = foil(ctx, color, 230, 290);
    ctx.font = `600 30px ${mont}`;
    spaced(ctx, art.tag, x, 260, 9, "left");
    const px = fit(ctx, (p) => `700 ${p}px ${disp}`, t, 860, 150);
    ctx.font = `700 ${px}px ${disp}`;
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "rgba(0,0,0,.4)";
    ctx.shadowBlur = 20;
    const lines = wrap(ctx, t, 860);
    lines.forEach((ln, i) => ctx.fillText(ln, x, 360 + i * px * 1.02));
    ctx.shadowBlur = 0;
    const yb = 360 + (lines.length - 1) * px * 1.02 + px * 0.5 + 40;
    ctx.fillStyle = foil(ctx, color, yb, yb + 6);
    ctx.fillRect(x, yb, 120, 6);
    pill(ctx, x, yb + 50, "RESERVÁ TU TURNO ONLINE", color, mont, "left");
    return c;
  }

  // Centrado y Con marco: viñeta suave para que el texto se lea siempre.
  const v = ctx.createRadialGradient(800, 450, 120, 800, 450, 980);
  v.addColorStop(0, "rgba(0,0,0,.38)");
  v.addColorStop(1, "rgba(0,0,0,.78)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, c.width, c.height);
  if (style === "marco") {
    ctx.strokeStyle = foil(ctx, color, 0, 900);
    ctx.lineWidth = 4;
    ctx.strokeRect(60, 60, 1480, 780);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(78, 78, 1444, 744);
    ctx.fillStyle = foil(ctx, color, 0, 900);
    for (const [x, y] of [
      [60, 60],
      [1540, 60],
      [60, 840],
      [1540, 840],
    ])
      diamond(ctx, x, y, 14);
  }
  ctx.textAlign = "center";
  ctx.fillStyle = foil(ctx, color, 160, 250);
  ctx.strokeStyle = ctx.fillStyle;
  drawIcon(ctx, art.icon, 800, 205, 84);
  const px = fit(ctx, (p) => `700 ${p}px ${disp}`, t, 1240, 170);
  ctx.font = `700 ${px}px ${disp}`;
  ctx.shadowColor = "rgba(0,0,0,.5)";
  ctx.shadowBlur = 26;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(t, 800, 380);
  ctx.shadowBlur = 0;
  ctx.fillStyle = foil(ctx, color, 520, 560);
  rule(ctx, 800, 380 + px * 0.58 + 10, 260, 18, 3);
  ctx.font = `600 28px ${mont}`;
  spaced(ctx, art.tag, 800, 380 + px * 0.58 + 58, 9);
  pill(ctx, 800, 380 + px * 0.58 + 112, "RESERVÁ TU TURNO ONLINE", color, mont, "center");
  return c;
}

function wrap(ctx: CanvasRenderingContext2D, t: string, max: number) {
  const words = t.split(/\s+/);
  const out: string[] = [];
  let cur = "";
  for (const w of words) {
    const nx = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(nx).width > max && cur) {
      out.push(cur);
      cur = w;
    } else cur = nx;
  }
  if (cur) out.push(cur);
  return out.slice(0, 2);
}

/** Botón dibujado «Reservá tu turno online» con relleno metalizado. */
function pill(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, color: string, font: string, align: "center" | "left") {
  ctx.font = `700 26px ${font}`;
  const tw = spacedWidth(ctx, label, 5);
  const bw = tw + 80;
  const bh = 64;
  const x0 = align === "center" ? x - bw / 2 : x;
  ctx.fillStyle = foil(ctx, color, y, y + bh);
  ctx.beginPath();
  ctx.roundRect(x0, y, bw, bh, bh / 2);
  ctx.fill();
  ctx.fillStyle = "#16120b";
  spaced(ctx, label, x0 + bw / 2, y + bh / 2 + 1, 5);
}
