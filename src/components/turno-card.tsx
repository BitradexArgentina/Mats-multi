"use client";

// Tarjeta «Turno confirmado» (como en Luciana Moyano Studio): la clienta la ve en «Tu turno»,
// la comparte en su historia (formato 1080×1920, copiando el @ del negocio) o la descarga.
// Se dibuja en el celular con canvas, en negro y oro, con el logo y los textos de cada tienda.
import { useEffect, useRef, useState } from "react";

export type CardData = {
  biz: string;
  logo?: string | null;
  name?: string | null;
  service: string;
  phrase: string;
  tag: string;
  handle?: string;
};

type Socials = { ig?: string; fb?: string; tk?: string };

const GOLD = ["#fff1c9", "#f0d48a", "#d4aa55", "#9c7428"];

function fam(v: string, fb: string) {
  if (typeof window === "undefined") return fb;
  const f = getComputedStyle(document.body).getPropertyValue(v).trim();
  return f ? `${f}, ${fb}` : fb;
}

function loadImg(src?: string | null): Promise<HTMLImageElement | null> {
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

function metal(x: CanvasRenderingContext2D, y0: number, y1: number) {
  const g = x.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, GOLD[0]);
  g.addColorStop(0.35, GOLD[1]);
  g.addColorStop(0.65, GOLD[2]);
  g.addColorStop(1, GOLD[3]);
  return g;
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

function fit(x: CanvasRenderingContext2D, t: string, font: (z: number) => string, size: number, max: number, min: number) {
  let z = size;
  x.font = font(z);
  while (x.measureText(t).width > max && z > min) x.font = font(--z);
  let s = t;
  if (x.measureText(s).width > max) {
    while (s.length > 3 && x.measureText(s + "…").width > max) s = s.slice(0, -1);
    s += "…";
  }
  return { s, z };
}

function waves(x: CanvasRenderingContext2D, W: number, H: number, flip: boolean, a = 1) {
  x.save();
  if (flip) {
    x.translate(W, H);
    x.rotate(Math.PI);
  }
  for (let i = 0; i < 4; i++) {
    x.beginPath();
    x.moveTo(-20, H * 0.8 + i * 14);
    x.bezierCurveTo(W * 0.25, H * 0.72 + i * 12, W * 0.55, H * 1.02 + i * 6, W + 20, H * 0.9 + i * 8);
    const g = x.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, "rgba(212,170,85,0)");
    g.addColorStop(0.5, `rgba(240,212,138,${(i ? 0.22 : 0.7) * a})`);
    g.addColorStop(1, "rgba(212,170,85,0)");
    x.strokeStyle = g;
    x.lineWidth = i ? 5 : 2;
    x.stroke();
  }
  x.restore();
}

function calIcon(x: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  x.save();
  x.lineWidth = s * 0.075;
  x.lineCap = "round";
  x.lineJoin = "round";
  rr(x, cx - s / 2, cy - s * 0.38, s, s * 0.86, s * 0.14);
  x.stroke();
  x.beginPath();
  x.moveTo(cx - s / 2, cy - s * 0.1);
  x.lineTo(cx + s / 2, cy - s * 0.1);
  x.moveTo(cx - s * 0.24, cy - s * 0.52);
  x.lineTo(cx - s * 0.24, cy - s * 0.3);
  x.moveTo(cx + s * 0.24, cy - s * 0.52);
  x.lineTo(cx + s * 0.24, cy - s * 0.3);
  x.moveTo(cx - s * 0.18, cy + s * 0.18);
  x.lineTo(cx - s * 0.03, cy + s * 0.32);
  x.lineTo(cx + s * 0.22, cy + s * 0.04);
  x.stroke();
  x.restore();
}

function heart(x: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  x.save();
  x.translate(cx, cy);
  x.scale(s / 52, s / 52);
  x.beginPath();
  x.moveTo(0, 22);
  x.bezierCurveTo(-34, 0, -30, -26, -14, -26);
  x.bezierCurveTo(-6, -26, -1, -20, 0, -14);
  x.bezierCurveTo(1, -20, 6, -26, 14, -26);
  x.bezierCurveTo(30, -26, 34, 0, 0, 22);
  x.closePath();
  x.lineWidth = 3.4;
  x.stroke();
  x.restore();
}

/** Encabezado: logo de la tienda o, si no hay, su nombre. Devuelve dónde termina. */
function header(x: CanvasRenderingContext2D, d: { biz: string }, logo: HTMLImageElement | null, cx: number, top: number, maxW: number, maxH: number, serif: string) {
  if (logo) {
    const k = Math.min(maxW / logo.naturalWidth, maxH / logo.naturalHeight);
    const w = logo.naturalWidth * k,
      h = logo.naturalHeight * k;
    x.drawImage(logo, cx - w / 2, top, w, h);
    return top + h;
  }
  x.textAlign = "center";
  x.fillStyle = metal(x, top, top + maxH * 0.6);
  const t = fit(x, d.biz.toUpperCase(), (z) => `600 ${z}px ${serif}`, maxH * 0.55, maxW, 30);
  x.fillText(t.s, cx, top + t.z);
  return top + t.z * 1.25;
}

export async function drawCard(d: CardData) {
  const W = 1672,
    H = 941,
    c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  const serif = fam("--font-display", "Georgia, serif"),
    sans = fam("--font-head", "Arial, sans-serif"),
    script = serif;
  try {
    await Promise.race([Promise.all([`italic 600 100px ${serif}`, `600 50px ${sans}`, `700 50px ${sans}`].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 3000))]);
  } catch {}
  const logo = await loadImg(d.logo);

  // fondo
  x.fillStyle = "#070605";
  x.fillRect(0, 0, W, H);
  const rg = (cx: number, cy: number, r: number, col: string) => {
    const q = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    q.addColorStop(0, col);
    q.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = q;
    x.fillRect(0, 0, W, H);
  };
  rg(W / 2, 0, 900, "rgba(212,170,85,.16)");
  rg(0, H, 600, "rgba(212,170,85,.12)");
  rg(W, H, 600, "rgba(212,170,85,.12)");
  waves(x, W, H, false, 0.9);
  waves(x, W, H, true, 0.6);

  // marco doble
  rr(x, 34, 30, W - 68, H - 60, 70);
  x.strokeStyle = metal(x, 30, H - 30);
  x.lineWidth = 4;
  x.stroke();
  rr(x, 52, 48, W - 104, H - 96, 56);
  x.strokeStyle = "rgba(212,170,85,.28)";
  x.lineWidth = 1.5;
  x.stroke();

  // logo o nombre
  const lb = header(x, d, logo, W / 2, 70, 560, 150, serif);

  // pastilla «TURNO Confirmado»
  const py = Math.max(lb + 18, 210),
    ph = 108;
  x.font = `700 60px ${sans}`;
  const w1 = x.measureText("TURNO").width;
  x.font = `italic 600 86px ${script}`;
  const w2 = x.measureText("Confirmado").width;
  const pw = 150 + w1 + 26 + w2 + 130,
    px = (W - pw) / 2;
  rr(x, px, py, pw, ph, ph / 2);
  const gp = x.createLinearGradient(px, 0, px + pw, 0);
  gp.addColorStop(0, "rgba(212,170,85,.10)");
  gp.addColorStop(0.5, "rgba(212,170,85,.22)");
  gp.addColorStop(1, "rgba(212,170,85,.10)");
  x.fillStyle = gp;
  x.fill();
  x.strokeStyle = metal(x, py, py + ph);
  x.lineWidth = 3;
  x.stroke();
  x.strokeStyle = GOLD[1];
  calIcon(x, px + 80, py + ph / 2 + 2, 70);
  x.textAlign = "left";
  x.fillStyle = "#fff7e6";
  x.font = `700 60px ${sans}`;
  x.fillText("TURNO", px + 145, py + ph / 2 + 21);
  x.fillStyle = metal(x, py + 10, py + ph - 10);
  x.font = `italic 600 86px ${script}`;
  x.fillText("Confirmado", px + 145 + w1 + 26, py + ph / 2 + 26);
  const ccx = px + pw - 64,
    ccy = py + ph / 2;
  x.beginPath();
  x.arc(ccx, ccy, 32, 0, Math.PI * 2);
  x.strokeStyle = GOLD[1];
  x.lineWidth = 3.5;
  x.stroke();
  x.beginPath();
  x.moveTo(ccx - 14, ccy + 1);
  x.lineTo(ccx - 4, ccy + 11);
  x.lineTo(ccx + 15, ccy - 10);
  x.lineWidth = 5;
  x.lineCap = "round";
  x.stroke();

  // nombre de la clienta, protagonista
  const nm = (d.name || "").trim() || "¡Gracias por elegirnos!";
  const ny = py + ph + 120;
  const n = fit(x, nm, (z) => `italic 600 ${z}px ${serif}`, 118, 1080, 60);
  x.textAlign = "center";
  x.fillStyle = metal(x, ny - n.z * 0.8, ny + n.z * 0.15);
  x.fillText(n.s, W / 2, ny);
  const nw = Math.min(1080, x.measureText(n.s).width);
  const line = (a: number, b: number, y: number) => {
    const g = x.createLinearGradient(a, 0, b, 0);
    const out = a < W / 2;
    g.addColorStop(out ? 0 : 1, "rgba(212,170,85,0)");
    g.addColorStop(out ? 1 : 0, "rgba(240,212,138,.9)");
    x.strokeStyle = g;
    x.lineWidth = 2.2;
    x.beginPath();
    x.moveTo(a, y);
    x.lineTo(b, y);
    x.stroke();
  };
  if (W / 2 - nw / 2 - 40 > 200) {
    line(170, W / 2 - nw / 2 - 40, ny - n.z * 0.3);
    line(W / 2 + nw / 2 + 40, W - 170, ny - n.z * 0.3);
  }

  // servicio
  const sy = ny + 50,
    sh = 92,
    sw = 1000,
    sx = (W - sw) / 2;
  rr(x, sx, sy, sw, sh, sh / 2);
  x.fillStyle = "rgba(0,0,0,.45)";
  x.fill();
  x.strokeStyle = metal(x, sy, sy + sh);
  x.lineWidth = 2.6;
  x.stroke();
  x.strokeStyle = GOLD[1];
  x.save();
  x.lineWidth = 3;
  x.translate(sx + 76, sy + sh / 2);
  x.beginPath();
  x.moveTo(0, -24);
  x.bezierCurveTo(4, -4, 4, -4, 24, 0);
  x.bezierCurveTo(4, 4, 4, 4, 0, 24);
  x.bezierCurveTo(-4, 4, -4, 4, -24, 0);
  x.bezierCurveTo(-4, -4, -4, -4, 0, -24);
  x.stroke();
  x.restore();
  x.strokeStyle = "rgba(212,170,85,.5)";
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(sx + 132, sy + 22);
  x.lineTo(sx + 132, sy + sh - 22);
  x.stroke();
  const sv = fit(x, d.service, (z) => `600 ${z}px ${sans}`, 46, sw - 200, 24);
  x.fillStyle = "#fff7e6";
  x.textAlign = "center";
  x.fillText(sv.s, sx + 132 + (sw - 132) / 2, sy + sh / 2 + sv.z * 0.35);

  // frase
  const fy = sy + sh + 112;
  x.strokeStyle = GOLD[1];
  heart(x, W / 2, fy - 64, 34);
  line(W / 2 - 330, W / 2 - 40, fy - 64);
  line(W / 2 + 40, W / 2 + 330, fy - 64);
  const ph2 = fit(x, d.phrase, (z) => `italic 600 ${z}px ${serif}`, 64, 1100, 34);
  x.fillStyle = "#fff7e6";
  x.fillText(ph2.s, W / 2, fy);

  // palabras de abajo
  if (d.tag) {
    x.font = `500 26px ${sans}`;
    const t = d.tag.toUpperCase();
    try {
      (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "6px";
    } catch {}
    const tw = Math.min(900, x.measureText(t).width + 90),
      ty = fy + 46;
    rr(x, (W - tw) / 2, ty, tw, 60, 30);
    x.strokeStyle = "rgba(240,212,138,.75)";
    x.lineWidth = 2;
    x.stroke();
    x.fillStyle = "#f4e7c8";
    x.fillText(fit(x, t, (z) => `500 ${z}px ${sans}`, 26, tw - 60, 16).s, W / 2, ty + 39);
    try {
      (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
    } catch {}
  }
  return c;
}

export type StoryBase = { biz: string; logo?: string | null; handle?: string };

export async function drawStory(d: CardData) {
  return storyFrom(d, await drawCard(d));
}

/** Historia 1080×1920: logo arriba, la tarjeta en el medio, el @ del negocio y marca de agua. */
export async function storyFrom(d: StoryBase, card: HTMLCanvasElement) {
  const W = 1080,
    H = 1920,
    c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  const serif = fam("--font-display", "Georgia, serif"),
    sans = fam("--font-head", "Arial, sans-serif");
  const logo = await loadImg(d.logo);
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0d0b08");
  g.addColorStop(0.5, "#14100a");
  g.addColorStop(1, "#070605");
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  const rg = (cx: number, cy: number, r: number, col: string) => {
    const q = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    q.addColorStop(0, col);
    q.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = q;
    x.fillRect(0, 0, W, H);
  };
  rg(W / 2, 900, 800, "rgba(212,170,85,.16)");
  x.save();
  x.translate(0, -260);
  waves(x, W, 900, true, 1);
  x.restore();
  x.save();
  x.translate(0, H - 520);
  waves(x, W, 640, false, 1);
  x.restore();

  // logo arriba
  header(x, d, logo, W / 2, 170, 760, 260, serif);

  // tarjeta
  const cw = 1000,
    ch = (cw * card.height) / card.width,
    cx = (W - cw) / 2,
    cy = 560;
  x.save();
  x.shadowColor = "rgba(212,170,85,.35)";
  x.shadowBlur = 60;
  rr(x, cx, cy, cw, ch, 30);
  x.fillStyle = "#070605";
  x.fill();
  x.restore();
  x.save();
  rr(x, cx, cy, cw, ch, 30);
  x.clip();
  x.drawImage(card, cx, cy, cw, ch);
  x.restore();

  // @ del negocio
  if (d.handle) {
    const by = cy + ch + 110,
      bw = 760,
      bh = 112,
      bx = (W - bw) / 2;
    rr(x, bx, by, bw, bh, bh / 2);
    x.fillStyle = "rgba(0,0,0,.5)";
    x.fill();
    x.strokeStyle = metal(x, by, by + bh);
    x.lineWidth = 3;
    x.stroke();
    // ícono de cámara (Instagram)
    x.strokeStyle = GOLD[1];
    x.lineWidth = 5;
    rr(x, bx + 46, by + 26, 60, 60, 18);
    x.stroke();
    x.beginPath();
    x.arc(bx + 76, by + 56, 14, 0, Math.PI * 2);
    x.stroke();
    x.fillStyle = GOLD[1];
    x.beginPath();
    x.arc(bx + 94, by + 38, 4, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = "rgba(212,170,85,.5)";
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(bx + 136, by + 24);
    x.lineTo(bx + 136, by + bh - 24);
    x.stroke();
    const t = fit(x, d.handle, (z) => `600 ${z}px ${sans}`, 46, bw - 190, 24);
    x.fillStyle = "#fff7e6";
    x.textAlign = "center";
    x.fillText(t.s, bx + 136 + (bw - 136) / 2, by + bh / 2 + t.z * 0.36);
  }

  // marca de agua abajo
  x.globalAlpha = 0.28;
  header(x, d, logo, W / 2, H - 330, 520, 150, serif);
  x.globalAlpha = 1;
  return c;
}

const blobOf = (c: HTMLCanvasElement) => new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.92));

function handleOf(k: "ig" | "fb" | "tk", v?: string) {
  const s = String(v || "")
    .trim()
    .replace(/^https?:\/\/(www\.|m\.)?(instagram|facebook|tiktok)\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "");
  return s ? (k === "fb" ? s : "@" + s) : "";
}
function urlOf(k: "ig" | "fb" | "tk", v?: string) {
  const s = String(v || "").trim();
  if (!s) return "";
  if (/^https?:\/\//.test(s)) return s;
  const u = s.replace(/^@/, "");
  return k === "ig" ? `https://www.instagram.com/${u}` : k === "fb" ? `https://www.facebook.com/${u}` : `https://www.tiktok.com/@${u}`;
}

const NETS: ["ig" | "fb" | "tk", string][] = [
  ["ig", "Instagram"],
  ["fb", "Facebook"],
  ["tk", "TikTok"],
];

function NetIcon({ k }: { k: "ig" | "fb" | "tk" }) {
  if (k === "ig")
    return (
      <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.3" cy="6.7" r="1" fill="currentColor" />
      </svg>
    );
  if (k === "fb")
    return (
      <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor">
        <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor">
      <path d="M16.6 3c.3 2.2 1.6 3.7 3.9 3.9v3c-1.4.1-2.7-.3-3.9-1v6.3c0 3.2-2.4 5.8-5.7 5.8S5.2 18.5 5.2 15.3s2.6-5.7 5.9-5.6v3.1c-1.5-.3-2.8.9-2.8 2.5 0 1.4 1.1 2.6 2.6 2.6 1.6 0 2.6-1.1 2.6-2.9V3h3.1z" />
    </svg>
  );
}

export function TurnoCard({ data, socials }: { data: Omit<CardData, "handle">; socials: Socials }) {
  const handle = pickHandle(socials);
  const d: CardData = { ...data, handle };
  return (
    <ShareKit
      key={JSON.stringify(d)}
      socials={socials}
      card={() => drawCard(d)}
      story={async () => storyFrom(d, await drawCard(d))}
      names={["Turno confirmado.jpg", "Turno confirmado historia.jpg", "Mi turno.jpg"]}
      alt="Turno confirmado"
      ratio="aspect-[1672/941]"
    />
  );
}

export function pickHandle(socials: Socials) {
  if (socials.ig) return handleOf("ig", socials.ig);
  const t = NETS.find(([k]) => socials[k]);
  return t ? handleOf(t[0], socials[t[0]]) : "";
}

/** Vista previa + «Compartir en mi historia» + Descargar · Horizontal + etiquetanos/seguinos (como Luciana). */
export function ShareKit({
  socials,
  card,
  story,
  names,
  alt,
  ratio,
  note,
  full,
  preview = true,
}: {
  socials: Socials;
  card: () => Promise<HTMLCanvasElement>;
  story: () => Promise<HTMLCanvasElement>;
  names: [string, string, string];
  alt: string;
  ratio: string;
  note?: string;
  full?: { label: string; sub: string; draw: () => Promise<HTMLCanvasElement>; name: string };
  preview?: boolean;
}) {
  const tag = NETS.find(([k]) => socials[k]);
  const handle = socials.ig ? handleOf("ig", socials.ig) : tag ? handleOf(tag[0], socials[tag[0]]) : "";
  const [img, setImg] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const storyFile = useRef<File | null>(null);
  const fns = useRef({ card, story, file: names[2] });

  useEffect(() => {
    let alive = true;
    (async () => {
      if (preview) {
        const c = await fns.current.card();
        if (!alive) return;
        try {
          setImg(c.toDataURL("image/jpeg", 0.9));
        } catch {
          setImg(null);
        }
      }
      try {
        const s = await fns.current.story();
        storyFile.current = new File([await blobOf(s)], fns.current.file, { type: "image/jpeg" });
      } catch {}
    })();
    return () => {
      alive = false;
    };
  }, [preview]);

  const say = (m: string) => {
    setHint(m);
    setTimeout(() => setHint(null), 6000);
  };

  async function copy() {
    if (!handle) return false;
    try {
      await navigator.clipboard.writeText(handle);
      return true;
    } catch {
      return false;
    }
  }

  async function saveCanvas(c: HTMLCanvasElement, n: string, done = "Descargada") {
    const b = await blobOf(c);
    try {
      const f = new File([b], n, { type: "image/jpeg" });
      if (/iPhone|iPad/i.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f] });
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    const u = URL.createObjectURL(b);
    const a = document.createElement("a");
    a.href = u;
    a.download = n;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
    say(done);
  }

  async function share() {
    const ok = await copy();
    let f = storyFile.current;
    if (!f) {
      say("Preparando tu imagen…");
      f = new File([await blobOf(await story())], names[2], { type: "image/jpeg" });
      storyFile.current = f;
    }
    const msg = handle ? (ok ? `Copiamos ${handle}. En la historia tocá «Aa» o el sticker de mención y pegalo.` : `Etiquetanos como ${handle}.`) : "¡Gracias por compartir!";
    try {
      if (navigator.canShare?.({ files: [f] })) {
        say(msg);
        await navigator.share({ files: [f] });
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    await saveCanvas(await story(), names[1]);
    say(msg);
  }

  const follow = NETS.map(([k, n]) => [k, n, urlOf(k, socials[k])] as const).filter((x) => x[2]);

  return (
    <div className="space-y-3">
      {preview && (
        <div className="overflow-hidden rounded-2xl border border-[var(--gold-line)] bg-[#070605] shadow-[0_20px_40px_-20px_rgba(0,0,0,.9)]">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img} alt={alt} className={`block w-full ${ratio}`} />
          ) : (
            <div className={`grid place-items-center text-sm text-[var(--soft)] ${ratio}`}>Preparando tu tarjeta…</div>
          )}
        </div>
      )}
      <button type="button" onClick={share} className="btn btn-primary !min-h-[52px] !rounded-2xl">
        Compartir en mi historia
      </button>
      <div className="flex items-center justify-center gap-1.5 text-[13px] text-[var(--soft)]">
        <button type="button" onClick={async () => saveCanvas(await story(), names[1])} className="px-1.5 py-1 underline underline-offset-2">
          Descargar
        </button>
        <i className="not-italic opacity-60">·</i>
        <button type="button" onClick={async () => saveCanvas(await card(), names[0])} className="px-1.5 py-1 underline underline-offset-2">
          Horizontal
        </button>
      </div>
      {note && <p className="text-center text-[12.5px] text-[var(--soft)]">{note}</p>}
      {full && (
        <button
          type="button"
          onClick={async () => saveCanvas(await full.draw(), full.name, "Descargada con monto y código. Guardala, no la compartas.")}
          className="flex w-full flex-col items-center rounded-2xl border border-dashed border-[var(--gold-line)] px-4 py-2.5 text-[14px] font-semibold"
        >
          {full.label}
          <small className="text-[12px] font-normal text-[var(--soft)]">{full.sub}</small>
        </button>
      )}
      {(handle || follow.length > 0) && (
        <div className="space-y-2.5 rounded-2xl border border-[var(--gold-soft)] bg-[linear-gradient(135deg,rgba(212,170,85,.10),rgba(212,170,85,.03))] p-3">
          {handle && (
            <>
              <p className="text-center text-[13.5px]">Etiquetanos y participá por beneficios</p>
              <button
                type="button"
                onClick={async () => say((await copy()) ? `Copiamos ${handle}` : `Mantené apretado para copiar ${handle}`)}
                className="flex h-10 w-full items-center justify-between gap-2 rounded-full border border-dashed border-[var(--gold-line)] bg-black/30 pl-4 pr-1.5 text-[14px] font-semibold"
              >
                <b className="truncate">{handle}</b>
                <span className="rounded-full px-3 py-1 text-[12px] text-[#17130b] [background:var(--metal)]">Copiar</span>
              </button>
            </>
          )}
          {follow.length > 0 && (
            <div className="flex items-center justify-center gap-2">
              <small className="mr-1 text-[12px] text-[var(--soft)]">Seguinos</small>
              {follow.map(([k, n, u]) => (
                <a key={k} href={u} target="_blank" rel="noopener" aria-label={n} className="grid h-9 w-9 place-items-center rounded-full border border-[var(--gold-line)] text-[var(--pk)]">
                  <NetIcon k={k} />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
      {hint && (
        <p role="status" className="fixed inset-x-4 bottom-6 z-50 mx-auto max-w-sm rounded-2xl border border-[var(--gold-line)] bg-[#0d0b08] px-4 py-3 text-center text-[13.5px] shadow-xl">
          {hint}
        </p>
      )}
    </div>
  );
}

/* ---------- Gift card (mismo diseño que GiftCardView, en canvas para descargar) ---------- */
export type GiftDraw = { biz: string; logo?: string | null; para: string; de?: string; msg?: string; label: string; value: string; code: string; exp: string; handle?: string };

export async function drawGift(g: GiftDraw, hidden: boolean) {
  const W = 1550,
    H = 1014,
    q = W / 100,
    c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  const serif = fam("--font-display", "Georgia, serif"),
    sans = fam("--font-head", "Arial, sans-serif");
  try {
    await Promise.race([Promise.all([`italic 600 60px ${serif}`, `600 50px ${sans}`].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 3000))]);
  } catch {}
  const logo = await loadImg(g.logo);
  rr(x, 0, 0, W, H, 4.2 * q);
  x.save();
  x.clip();
  const bg = x.createLinearGradient(0, 0, W * 0.6, H);
  bg.addColorStop(0, "#1b1915");
  bg.addColorStop(0.7, "#0b0a09");
  x.fillStyle = bg;
  x.fillRect(0, 0, W, H);
  const rg = (cx: number, cy: number, r: number, col: string) => {
    const k = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    k.addColorStop(0, col);
    k.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = k;
    x.fillRect(0, 0, W, H);
  };
  rg(W * 0.85, 0, W * 0.7, "rgba(212,170,85,.22)");
  rg(0, H, W * 0.55, "rgba(212,170,85,.14)");
  x.restore();
  rr(x, 1, 1, W - 2, H - 2, 4.2 * q);
  x.strokeStyle = "rgba(212,170,85,.38)";
  x.lineWidth = 3;
  x.stroke();
  rr(x, 2.2 * q, 2.2 * q, W - 4.4 * q, H - 4.4 * q, 2.6 * q);
  x.strokeStyle = "rgba(212,170,85,.3)";
  x.lineWidth = 2;
  x.stroke();

  // logo y pastilla
  const lb = header(x, g, logo, W / 2, 5 * q, 40 * q, 10 * q, serif);
  x.font = `700 ${2.1 * q}px ${sans}`;
  try {
    (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${0.42 * 2.1 * q}px`;
  } catch {}
  const pt = "GIFT CARD",
    pw = x.measureText(pt).width + 5.2 * q,
    ph = 2.1 * q + 1.4 * q,
    py = lb + 1.2 * q;
  rr(x, (W - pw) / 2, py, pw, ph, ph / 2);
  x.fillStyle = metal(x, py, py + ph);
  x.fill();
  x.fillStyle = "#17130b";
  x.textAlign = "center";
  x.fillText(pt, W / 2 + 0.2 * q, py + ph / 2 + 0.75 * q);
  try {
    (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px";
  } catch {}

  // PARA
  const bx = 6 * q,
    by = 33 * q,
    bw = 46 * q,
    bh = 15 * q;
  rr(x, bx, by, bw, bh, 2 * q);
  x.fillStyle = "rgba(0,0,0,.35)";
  x.fill();
  x.strokeStyle = "rgba(212,170,85,.38)";
  x.lineWidth = 2;
  x.stroke();
  x.textAlign = "left";
  x.fillStyle = GOLD[2];
  x.font = `500 ${1.9 * q}px ${sans}`;
  x.fillText("P A R A", bx + 3 * q, by + 4.4 * q);
  const nm = fit(x, g.para || "Su nombre", (z) => `italic 600 ${z}px ${serif}`, 6.4 * q, bw - 9 * q, 2.4 * q);
  x.fillStyle = "#f4ead2";
  x.fillText(nm.s, bx + 3 * q, by + 10.6 * q);
  x.fillStyle = GOLD[2];
  x.font = `${3 * q}px ${serif}`;
  x.textAlign = "right";
  x.fillText("♡", bx + bw - 2.4 * q, by + bh - 1.8 * q);

  // dedicatoria
  if (g.msg || g.de) {
    x.textAlign = "right";
    let y = 36 * q;
    if (g.msg) {
      x.font = `italic 500 ${3.1 * q}px ${serif}`;
      x.fillStyle = "#efe3c4";
      const words = `“${g.msg}”`.split(" ");
      let line = "";
      const lines: string[] = [];
      for (const w of words) {
        const t = line ? line + " " + w : w;
        if (x.measureText(t).width > 34 * q && line) {
          lines.push(line);
          line = w;
        } else line = t;
      }
      if (line) lines.push(line);
      lines.slice(0, 4).forEach((l) => {
        x.fillText(l, W - 6 * q, y);
        y += 3.9 * q;
      });
    }
    if (g.de) {
      x.font = `600 ${2.5 * q}px ${sans}`;
      x.fillStyle = GOLD[2];
      x.fillText(g.msg ? g.de : `De ${g.de}`, W - 6 * q, y + 0.6 * q);
    }
  }

  // valor
  x.textAlign = "left";
  const vy = H - 5.5 * q;
  const value = hidden && g.label === "MONTO" ? "$ ••••" : g.value;
  const v = fit(x, value, (z) => `600 ${z}px ${sans}`, 5.6 * q, 56 * q, 2.4 * q);
  x.strokeStyle = "rgba(212,170,85,.38)";
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(6 * q, vy - v.z - 5 * q);
  x.lineTo(6 * q + Math.min(56 * q, Math.max(20 * q, x.measureText(v.s).width)), vy - v.z - 5 * q);
  x.stroke();
  x.fillStyle = GOLD[2];
  x.font = `500 ${1.9 * q}px ${sans}`;
  x.fillText(g.label.split("").join(" "), 6 * q, vy - v.z - 1.6 * q);
  x.font = `600 ${v.z}px ${sans}`;
  x.fillStyle = metal(x, vy - v.z, vy);
  x.fillText(v.s, 6 * q, vy - 0.4 * q);

  // código
  x.textAlign = "right";
  x.font = `600 ${3 * q}px ui-monospace, monospace`;
  x.fillStyle = "#f4ead2";
  x.fillText(hidden ? "••-••••-••••" : g.code, W - 6 * q, vy - 3.2 * q);
  x.font = `500 ${1.9 * q}px ${sans}`;
  x.fillStyle = "#a39a8c";
  x.fillText(g.exp, W - 6 * q, vy - 0.4 * q);
  return c;
}
