// Tarjeta «Turno confirmado», gift card e historia con el MISMO diseño de Luciana Moyano Studio
// (moño, marco y ondas de luz), sin su nombre: cada tienda pone su logo, sus datos y su color.
// Las plantillas (public/cards/*.webp) son las de Luciana sin textos; se tiñen con el color de la tienda.

const TPL = { turno: "/cards/turno.webp", gift: "/cards/gift.webp", historia: "/cards/historia.webp" } as const;

export function brandOf(): string {
  if (typeof document === "undefined") return "#d4aa55";
  const el = document.querySelector(".store") ?? document.querySelector('[style*="--brand"]') ?? document.body;
  const v = getComputedStyle(el).getPropertyValue("--brand").trim();
  return /^#[0-9a-f]{6}$/i.test(v) ? v : "#d4aa55";
}

export function fam(v: string, fb: string) {
  if (typeof window === "undefined") return fb;
  const f = getComputedStyle(document.body).getPropertyValue(v).trim();
  return f ? `${f}, ${fb}` : fb;
}

export function loadImg(src?: string | null): Promise<HTMLImageElement | null> {
  return new Promise((res) => {
    if (!src) return res(null);
    const i = new Image();
    if (/^https?:/.test(src)) i.crossOrigin = "anonymous";
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = src;
    setTimeout(() => res(null), 6000);
  });
}

function hsv(hex: string) {
  const n = parseInt(hex.slice(1), 16),
    r = ((n >> 16) & 255) / 255,
    g = ((n >> 8) & 255) / 255,
    b = (n & 255) / 255;
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: ((h * 60 + 360) % 360) / 60, s: mx ? d / mx : 0, v: mx };
}

/** Color de la tienda más claro (para brillos y textos sobre negro). */
export function light(hex: string, k = 0.55) {
  const n = parseInt(hex.slice(1), 16);
  const m = (c: number) => Math.round(c + (255 - c) * k);
  return `rgb(${m((n >> 16) & 255)},${m((n >> 8) & 255)},${m(n & 255)})`;
}
export function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

const cache = new Map<string, Promise<HTMLCanvasElement | null>>();

/** Plantilla teñida con el color de la tienda: cambia el tono y conserva luces y sombras. */
export function tpl(k: keyof typeof TPL, hex: string): Promise<HTMLCanvasElement | null> {
  const key = k + hex;
  if (!cache.has(key))
    cache.set(
      key,
      loadImg(TPL[k]).then((im) => {
        if (!im) return null;
        const c = document.createElement("canvas");
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        const x = c.getContext("2d", { willReadFrequently: true })!;
        x.drawImage(im, 0, 0);
        const t = hsv(hex),
          ks = Math.min(1.2, t.s / 0.8),
          d = x.getImageData(0, 0, c.width, c.height),
          p = d.data,
          h = t.h,
          i6 = Math.floor(h),
          f = h - i6;
        for (let i = 0; i < p.length; i += 4) {
          const r = p[i],
            g = p[i + 1],
            b = p[i + 2];
          const v = Math.max(r, g, b);
          if (!v) continue;
          const s = Math.min(1, ((v - Math.min(r, g, b)) / v) * ks);
          const P = v * (1 - s),
            Q = v * (1 - s * f),
            T = v * (1 - s * (1 - f));
          let R = v,
            G = T,
            B = P;
          switch (i6 % 6) {
            case 1: R = Q; G = v; B = P; break;
            case 2: R = P; G = v; B = T; break;
            case 3: R = P; G = Q; B = v; break;
            case 4: R = T; G = P; B = v; break;
            case 5: R = v; G = P; B = Q; break;
          }
          p[i] = R;
          p[i + 1] = G;
          p[i + 2] = B;
        }
        x.putImageData(d, 0, 0);
        return c;
      }),
    );
  return cache.get(key)!;
}

function rr(x: CanvasRenderingContext2D, X: number, Y: number, w: number, h: number, r: number) {
  x.beginPath();
  x.moveTo(X + r, Y);
  x.arcTo(X + w, Y, X + w, Y + h, r);
  x.arcTo(X + w, Y + h, X, Y + h, r);
  x.arcTo(X, Y + h, X, Y, r);
  x.arcTo(X, Y, X + w, Y, r);
  x.closePath();
}

async function fonts(list: string[]) {
  try {
    await Promise.race([Promise.all(list.map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 3000))]);
  } catch {}
}

/** Logo de la tienda (fundido con el fondo) o su nombre, centrado en una caja. */
function brand(x: CanvasRenderingContext2D, logo: HTMLImageElement | null, name: string, cx: number, cy: number, bw: number, bh: number, serif: string, glowCol: string) {
  if (logo && logo.naturalWidth) {
    const k = Math.min(bw / logo.naturalWidth, bh / logo.naturalHeight),
      w = logo.naturalWidth * k,
      h = logo.naturalHeight * k;
    x.save();
    x.globalCompositeOperation = "lighten";
    x.drawImage(logo, cx - w / 2, cy - h / 2, w, h);
    x.restore();
    return;
  }
  const t = name.toUpperCase();
  let z = bh * 0.5;
  x.font = `600 ${z}px ${serif}`;
  while (x.measureText(t).width > bw && z > 20) {
    z -= 2;
    x.font = `600 ${z}px ${serif}`;
  }
  x.save();
  x.textAlign = "center";
  x.fillStyle = "#fff";
  x.shadowColor = glowCol;
  x.shadowBlur = 14;
  try {
    x.letterSpacing = `${z * 0.06}px`;
  } catch {}
  x.fillText(t, cx, cy + z * 0.34);
  x.restore();
}

function heart(x: CanvasRenderingContext2D, cx: number, cy: number, sz: number, col: string, lw = 0.11) {
  x.save();
  x.lineWidth = sz * lw;
  x.strokeStyle = col;
  x.beginPath();
  x.moveTo(cx, cy + sz * 0.35);
  x.bezierCurveTo(cx - sz * 0.62, cy - sz * 0.05, cx - sz * 0.42, cy - sz * 0.55, cx, cy - sz * 0.22);
  x.bezierCurveTo(cx + sz * 0.42, cy - sz * 0.55, cx + sz * 0.62, cy - sz * 0.05, cx, cy + sz * 0.35);
  x.stroke();
  x.restore();
}

function sparkle(x: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  x.save();
  x.fillStyle = "#fff";
  x.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2,
      r = i % 2 ? s * 0.22 : s;
    x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  x.closePath();
  x.fill();
  const t = (X: number, Y: number, q: number) => {
    x.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2,
        r = i % 2 ? q * 0.25 : q;
      x.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r);
    }
    x.closePath();
    x.fill();
  };
  t(cx + s * 0.95, cy - s * 0.7, s * 0.38);
  t(cx - s * 0.9, cy + s * 0.75, s * 0.28);
  x.restore();
}

export type TurnoDraw = { biz: string; logo?: string | null; name?: string | null; service: string; phrase: string; tag: string; color?: string };

/** Tarjeta «Turno confirmado» 1672×941 (Luciana v47): nombre protagonista, servicio, frase y etiquetas. */
export async function drawTurno(d: TurnoDraw) {
  const col = d.color || brandOf(),
    W = 1672,
    H = 941,
    c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  const serif = fam("--font-display", "Georgia, serif"),
    sans = fam("--font-head", "Poppins, Arial, sans-serif"),
    pf = fam("--font-playfair", "Georgia, serif");
  await fonts([`italic 600 110px ${serif}`, `600 54px ${sans}`, `italic 600 60px ${pf}`, `600 40px ${serif}`]);
  const [bg, logo] = await Promise.all([tpl("turno", col), loadImg(d.logo)]);
  if (bg) x.drawImage(bg, 0, 0, W, H);
  else {
    x.fillStyle = "#0b0908";
    x.fillRect(0, 0, W, H);
  }
  const L = light(col, 0.6),
    glowC = rgba(col, 0.85);
  const glow = (r: number, cc?: string) => {
    x.shadowColor = r ? cc || light(col, 0.45) : "transparent";
    x.shadowBlur = r;
  };
  brand(x, logo, d.biz, 836, 118, 640, 132, serif, glowC);

  // nombre protagonista
  let nm = String(d.name || "").trim().replace(/\s+/g, " ");
  if (!nm) nm = "¡Gracias por elegirnos!";
  const NF = (z: number) => `italic 600 ${z}px ${serif}`;
  let z = 124,
    L1 = [nm];
  x.font = NF(z);
  while (x.measureText(nm).width > 1060 && z > 84) {
    z -= 2;
    x.font = NF(z);
  }
  if (x.measureText(nm).width > 1060) {
    const w = nm.split(" ");
    let best: [number, string, string] | null = null;
    for (let i = 1; i < w.length; i++) {
      const a = w.slice(0, i).join(" "),
        b = w.slice(i).join(" ");
      x.font = NF(80);
      const m = Math.max(x.measureText(a).width, x.measureText(b).width);
      if (!best || m < best[0]) best = [m, a, b];
    }
    if (best) {
      L1 = [best[1], best[2]];
      z = 74;
      x.font = NF(z);
      while (Math.max(...L1.map((t) => x.measureText(t).width)) > 1150 && z > 44) {
        z -= 2;
        x.font = NF(z);
      }
    } else
      while (x.measureText(nm).width > 1150 && z > 40) {
        z -= 2;
        x.font = NF(z);
      }
  }
  x.textAlign = "center";
  x.fillStyle = "#fff";
  glow(18);
  const cy = 418;
  if (L1.length === 1) x.fillText(L1[0], 836, cy + z * 0.33);
  else {
    x.fillText(L1[0], 836, cy - z * 0.22);
    x.fillText(L1[1], 836, cy + z * 0.74);
  }
  glow(0);
  if (L1.length === 1) {
    const tw = x.measureText(L1[0]).width,
      l = 836 - tw / 2 - 40,
      r = 836 + tw / 2 + 40;
    const ln = (a: number, b: number, rev: boolean) => {
      if (b - a < 50) return;
      const g = x.createLinearGradient(a, 0, b, 0);
      g.addColorStop(rev ? 1 : 0, rgba(col, 0));
      g.addColorStop(rev ? 0 : 1, L);
      x.strokeStyle = g;
      x.lineWidth = 2.4;
      glow(10);
      x.beginPath();
      x.moveTo(a, cy + 8);
      x.lineTo(b, cy + 8);
      x.stroke();
      glow(0);
    };
    ln(178, l, false);
    ln(r, 1500, true);
  }

  // servicio (dentro de la cápsula) con su ícono
  glow(14);
  sparkle(x, 476, 559, 26);
  glow(0);
  const sv = String(d.service || "").trim(),
    SF = (q: number) => `600 ${q}px ${sans}`;
  let q = 54,
    S = [sv];
  x.font = SF(q);
  while (x.measureText(sv).width > 660 && q > 34) {
    q--;
    x.font = SF(q);
  }
  if (x.measureText(sv).width > 660) {
    const w = sv.split(" ");
    let best: [number, string, string] | null = null;
    for (let i = 1; i < w.length; i++) {
      const a = w.slice(0, i).join(" "),
        b = w.slice(i).join(" ");
      x.font = SF(30);
      const m = Math.max(x.measureText(a).width, x.measureText(b).width);
      if (!best || m < best[0]) best = [m, a, b];
    }
    if (best) {
      S = [best[1], best[2]];
      q = 32;
      x.font = SF(q);
      while (Math.max(...S.map((t) => x.measureText(t).width)) > 660 && q > 18) {
        q--;
        x.font = SF(q);
      }
    }
  }
  x.save();
  x.translate(960, 556);
  x.transform(1, 0, -0.16, 1, 0, 0);
  x.fillStyle = "#fff";
  glow(10);
  x.textAlign = "center";
  if (S.length === 1) x.fillText(S[0], 0, q * 0.36);
  else {
    x.fillText(S[0], 0, -q * 0.2);
    x.fillText(S[1], 0, q * 0.95);
  }
  x.restore();
  glow(0);

  // — ♡ — y frase
  {
    const g1 = x.createLinearGradient(530, 0, 790, 0);
    g1.addColorStop(0, rgba(col, 0));
    g1.addColorStop(1, L);
    const g2 = x.createLinearGradient(882, 0, 1142, 0);
    g2.addColorStop(0, L);
    g2.addColorStop(1, rgba(col, 0));
    x.lineWidth = 2.4;
    glow(8);
    x.strokeStyle = g1;
    x.beginPath();
    x.moveTo(530, 654);
    x.lineTo(790, 654);
    x.stroke();
    x.strokeStyle = g2;
    x.beginPath();
    x.moveTo(882, 654);
    x.lineTo(1142, 654);
    x.stroke();
    heart(x, 836, 652, 40, L, 0.09);
    glow(0);
  }
  const ph = String(d.phrase || "").trim();
  if (ph) {
    let pz = 66;
    const PF = (k: number) => `italic 600 ${k}px ${pf}`;
    x.font = PF(pz);
    while (x.measureText(ph).width > 1080 && pz > 30) {
      pz -= 2;
      x.font = PF(pz);
    }
    x.fillStyle = "#fff";
    x.textAlign = "center";
    glow(14);
    const pw = x.measureText(ph).width;
    x.fillText(ph, 836 - pz * 0.35, 724);
    heart(x, 836 - pz * 0.35 + pw / 2 + pz * 0.55, 706, pz * 0.62, "#fff", 0.07);
    glow(0);
  }
  const tg = String(d.tag || "").trim().toUpperCase();
  if (tg) {
    let tz = 30;
    x.font = `500 ${tz}px ${sans}`;
    try {
      x.letterSpacing = "6px";
    } catch {}
    while (x.measureText(tg).width > 720 && tz > 16) {
      tz--;
      x.font = `500 ${tz}px ${sans}`;
    }
    x.fillStyle = "#fff";
    x.textAlign = "center";
    x.fillText(tg, 839, 839 + tz * 0.36);
    try {
      x.letterSpacing = "0px";
    } catch {}
  }
  return c;
}

export type StoryInfo = { biz: string; logo?: string | null; handle?: string; color?: string };

/** Historia 1080×1920 (Luciana v48/v54): logo arriba, la tarjeta al medio, el @ y la marca de agua. */
export async function drawStoryLu(d: StoryInfo, card: HTMLCanvasElement, gift = false) {
  const col = d.color || brandOf(),
    W = 1080,
    H = 1920,
    c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  const serif = fam("--font-display", "Georgia, serif"),
    sans = fam("--font-head", "Poppins, Arial, sans-serif");
  await fonts([`600 46px ${sans}`, `600 60px ${serif}`]);
  const [bg, logo] = await Promise.all([tpl("historia", col), loadImg(d.logo)]);
  if (bg) x.drawImage(bg, 0, 0, W, H);
  else {
    x.fillStyle = "#0b0908";
    x.fillRect(0, 0, W, H);
  }
  const sx = W / 938,
    sy = H / 1677;
  brand(x, logo, d.biz, W / 2, 334, 760, 210, serif, rgba(col, 0.85));
  const cw = 890 * sx,
    ch = (cw * card.height) / card.width,
    cx = gift ? (W - cw) / 2 : 24 * sx,
    cy = gift ? Math.min(743 * sy - ch / 2 + 10, 1215 - ch) : 743 * sy - ch / 2,
    r = gift ? 28 : 26;
  x.save();
  x.shadowColor = rgba(col, 0.55);
  x.shadowBlur = 46;
  rr(x, cx, cy, cw, ch, r);
  x.fillStyle = "#0a0806";
  x.fill();
  x.shadowBlur = 0;
  x.clip();
  x.drawImage(card, cx, cy, cw, ch);
  x.restore();
  const h = d.handle || d.biz;
  let z = 46;
  x.font = `600 ${z}px ${sans}`;
  while (x.measureText(h).width > 520 && z > 24) {
    z--;
    x.font = `600 ${z}px ${sans}`;
  }
  x.textAlign = "left";
  x.fillStyle = "#fff";
  x.shadowColor = light(col, 0.4);
  x.shadowBlur = 12;
  x.fillText(h, 305 * sx, 1128 * sy + z * 0.36);
  x.shadowBlur = 0;
  // marca de agua
  x.save();
  x.globalAlpha = 0.42;
  brand(x, logo, d.biz, W / 2, 1500, 620, 190, serif, "transparent");
  x.restore();
  return c;
}

export type GiftLu = { biz: string; logo?: string | null; para: string; de?: string; msg?: string; label: string; value: string; code: string; exp: string; color?: string };

/** Gift card 1550×1015 (Luciana v37): nombre en el recuadro PARA, dedicatoria, valor y código. */
export async function drawGiftLu(g: GiftLu, hidden: boolean, scale = 1) {
  const col = g.color || brandOf(),
    W = Math.round(1550 * scale),
    H = Math.round(1015 * scale),
    s = scale,
    c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  const P = fam("--font-head", "Poppins, system-ui, sans-serif"),
    SC = fam("--font-script", '"Segoe Script", cursive'),
    serif = fam("--font-display", "Georgia, serif");
  await fonts([`100px ${SC}`, `700 50px ${P}`, `600 30px ${P}`, `500 40px ${P}`, `italic 300 30px ${P}`, `400 26px ${P}`, `600 40px ${serif}`]);
  const [bg, logo] = await Promise.all([tpl("gift", col), loadImg(g.logo)]);
  const r0 = 64 * s;
  rr(x, 0, 0, W, H, r0);
  x.save();
  x.clip();
  if (bg) x.drawImage(bg, 0, 0, W, H);
  else {
    x.fillStyle = "#0b0908";
    x.fillRect(0, 0, W, H);
  }
  x.scale(s, s);
  const font = (w: string, sz: number, f: string) => {
    x.font = `${w} ${sz}px ${f}`;
  };
  const ls = (v: number) => {
    try {
      x.letterSpacing = `${v}px`;
    } catch {}
  };
  const tw = (t: string) => x.measureText(t).width;
  const L = light(col, 0.55);
  const glow = (b: number, cc?: string) => {
    x.shadowColor = b ? cc || rgba(col, 0.75) : "transparent";
    x.shadowBlur = b || 0;
  };
  const wrap = (t: string, maxW: number) => {
    const ws: string[] = [];
    String(t)
      .split(/\s+/)
      .filter(Boolean)
      .forEach((w) => {
        if (tw(w) <= maxW) return ws.push(w);
        let p = "";
        for (const ch of [...w]) {
          if (tw(p + ch) > maxW && p) {
            ws.push(p);
            p = ch;
          } else p += ch;
        }
        if (p) ws.push(p);
      });
    const out: string[] = [];
    let cur = "";
    for (const w of ws) {
      const t = cur ? cur + " " + w : w;
      if (tw(t) > maxW && cur) {
        out.push(cur);
        cur = w;
      } else cur = t;
    }
    if (cur) out.push(cur);
    return out;
  };
  // logo de la tienda arriba
  brand(x, logo, g.biz, 838, 178, 640, 150, serif, rgba(col, 0.85));
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.textBaseline = "alphabetic";
  // nombre de quien recibe (recuadro PARA)
  {
    const nm = String(g.para || "").trim() || "Su nombre",
      cx = 435,
      maxW = 420;
    let sz = 104,
      Ls = [nm];
    const fits = (lines: string[], q: number) => {
      font("", q, SC);
      return lines.every((l) => tw(l) + q * 0.42 <= maxW);
    };
    while (!fits(Ls, sz) && sz > 58) sz -= 2;
    if (!fits(Ls, sz) && nm.includes(" ")) {
      const w = nm.split(" ");
      let best: { a: string; b: string; m: number } | null = null;
      for (let i = 1; i < w.length; i++) {
        const a = w.slice(0, i).join(" "),
          b = w.slice(i).join(" ");
        font("", 10, SC);
        const m = Math.max(tw(a), tw(b));
        if (!best || m < best.m) best = { a, b, m };
      }
      Ls = [best!.a, best!.b];
      sz = 52;
      while (!fits(Ls, sz) && sz > 28) sz -= 2;
    }
    if (!fits(Ls, sz) && Ls.length === 1) {
      const ch = [...nm],
        h = Math.ceil(ch.length / 2);
      Ls = [ch.slice(0, h).join(""), ch.slice(h).join("")];
      sz = 52;
    }
    while (!fits(Ls, sz) && sz > 16) sz -= 2;
    font("", sz, SC);
    const lh = sz * 0.92,
      top = Ls.length === 1 ? 560 + sz * 0.18 : 548 - lh / 2 + sz * 0.32 + 4;
    let wmax = 0;
    glow(18);
    x.fillStyle = "#fff";
    Ls.forEach((l, i) => {
      const w = tw(l);
      wmax = Math.max(wmax, w);
      x.fillText(l, cx - (i === Ls.length - 1 ? sz * 0.2 : 0), top + i * lh);
    });
    glow(0);
    const lw = tw(Ls[Ls.length - 1]);
    heart(x, cx - sz * 0.2 + lw / 2 + sz * 0.27, top + (Ls.length - 1) * lh - sz * 0.34, sz * 0.3, "#fff");
    const sw = Math.min(380, Math.max(170, wmax * 0.9)),
      sy = 608;
    x.save();
    const gr = x.createLinearGradient(cx - sw / 2, 0, cx + sw / 2, 0);
    gr.addColorStop(0, rgba(col, 0));
    gr.addColorStop(0.35, L);
    gr.addColorStop(1, light(col, 0.75));
    x.strokeStyle = gr;
    x.lineWidth = 4;
    x.lineCap = "round";
    glow(12);
    x.beginPath();
    x.moveTo(cx - sw / 2, sy + 4);
    x.quadraticCurveTo(cx, sy - 12, cx + sw / 2, sy + 2);
    x.stroke();
    x.restore();
    glow(0);
  }
  // dedicatoria y quien regala
  {
    const cx = 1065,
      maxW = 500,
      top = 466,
      bot = 612,
      msg = String(g.msg || "").trim(),
      de = String(g.de || "").trim();
    const ms = msg ? "“" + msg + "”" : de ? "" : "“Un regalo pensado especialmente para vos”";
    let mz = 34,
      Ls: string[] = [];
    const sigZ = de ? 52 : 0,
      lay = (q: number) => {
        font("italic 300", q, P);
        Ls = ms ? wrap(ms, maxW) : [];
        return Ls.length * q * 1.32 + (de ? (Ls.length ? 14 : 0) + sigZ * 1.05 : 0);
      };
    while ((lay(mz) > bot - top || Ls.length > 3) && mz > 20) mz -= 1;
    const h = lay(mz);
    let y = top + (bot - top - h) / 2;
    x.fillStyle = light(col, 0.85);
    font("italic 300", mz, P);
    Ls.forEach((l) => {
      y += mz * 1.32;
      x.fillText(l, cx, y - mz * 0.32);
    });
    if (de) {
      x.fillStyle = "#fff";
      let q = sigZ;
      font("", q, SC);
      while (tw(de) > 400 && q > 16) {
        q -= 2;
        font("", q, SC);
      }
      y += (Ls.length ? 14 : 0) + sigZ * 1.05;
      const yy = y - sigZ * 0.3;
      glow(12);
      x.fillText(de, cx, yy);
      glow(0);
      const w = tw(de),
        ln = Math.max(22, Math.min(96, (maxW - w) / 2 - 22));
      x.strokeStyle = "rgba(255,255,255,.9)";
      x.lineWidth = 2.4;
      x.beginPath();
      x.moveTo(cx - w / 2 - 18 - ln, yy - q * 0.22);
      x.lineTo(cx - w / 2 - 18, yy - q * 0.22);
      x.moveTo(cx + w / 2 + 18, yy - q * 0.22);
      x.lineTo(cx + w / 2 + 18 + ln, yy - q * 0.22);
      x.stroke();
    }
  }
  // recuadro de abajo: servicio o monto
  {
    const svc = g.label !== "MONTO",
      cx = 428;
    x.fillStyle = "#fff";
    font("600", 25, P);
    ls(9);
    x.fillText(g.label, cx + 4.5, 716);
    ls(0);
    const val = hidden && !svc ? "$ ••••" : g.value,
      maxW = 500,
      cy = 798;
    if (!svc) {
      let q = 64;
      font("700", q, P);
      while (tw(val) > maxW && q > 26) {
        q -= 2;
        font("700", q, P);
      }
      glow(10);
      x.fillText(val, cx, cy + q * 0.36);
      glow(0);
    } else {
      let q = 48,
        Ls: string[] = [];
      const lay = (k: number) => {
        font("700", k, P);
        Ls = wrap(val, maxW);
        if (Ls.length > 2) Ls = [Ls[0], Ls.slice(1).join(" ")];
        return Ls.every((l) => tw(l) <= maxW) && Ls.length * k * 1.1 <= 96;
      };
      while (!lay(q) && q > 18) q -= 1;
      const lh = q * 1.1;
      glow(10);
      Ls.forEach((l, i) => x.fillText(l, cx, cy + (i - (Ls.length - 1) / 2) * lh + q * 0.36));
      glow(0);
    }
  }
  // código y vencimiento
  {
    const cx = 1168,
      code = hidden ? "••-••••-••••" : g.code || "XX-XXXX-XXXX";
    let q = 46;
    font("500", q, P);
    ls(q * 0.16);
    while (tw(code) > 460 && q > 22) {
      q -= 1;
      font("500", q, P);
      ls(q * 0.16);
    }
    x.fillStyle = "#fff";
    x.fillText(code, cx + q * 0.08, 792 + q * 0.36);
    ls(0);
    x.fillStyle = "rgba(255,255,255,.92)";
    font("400", 26, P);
    x.fillText(g.exp, cx, 874);
  }
  x.restore();
  return c;
}
