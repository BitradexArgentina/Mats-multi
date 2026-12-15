"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { dayKey, freeSlots, hm, longDay, zonedMs, type Busy } from "@/lib/slots";
import { fam, light, loadImg, rgba } from "./lu-cards";
import type { BookingConfig, Contact, StaffHours } from "@/types/db";

/**
 * «Agenda para historias» igual a la de Luciana Moyano Studio: elegís profesional y día, y se arma una imagen
 * 1080×1920 con los horarios disponibles y los reservados (sin nombres de clientes), con el logo y el color de la tienda.
 */
type Pro = { id: string; name: string; hours: StaffHours | null };
type Svc = { duration: number; staff: string[] };
type Info = { slug: string; bizId: string; name: string; logo?: string | null; color: string; tz: string; config: BookingConfig; social?: Contact };

/** La red social de la tienda (Instagram primero) para mostrar abajo de la imagen, en vez de la dirección web. */
function socialOf(c?: Contact): { net: string; handle: string } | null {
  const pick: [keyof Contact, string][] = [["instagram", "Instagram"], ["tiktok", "TikTok"], ["facebook", "Facebook"]];
  for (const [k, net] of pick) {
    const h = String(c?.[k] || "")
      .trim()
      .replace(/^https?:\/\/(www\.|m\.)?(instagram|facebook|tiktok)\.com\//i, "")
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
  try {
    const im = g.getImageData(0, 0, c.width, c.height);
    const d = im.data;
    const at = (X: number, Y: number) => (Math.min(c.height - 1, Y) * c.width + Math.min(c.width - 1, X)) * 4;
    const cs = [at(1, 1), at(c.width - 2, 1), at(1, c.height - 2), at(c.width - 2, c.height - 2)];
    solid = cs.filter((i) => d[i + 3] > 200).length >= 3;
    if (solid) {
      const bg = [0, 1, 2].map((k) => cs.reduce((t, i) => t + d[i + k], 0) / 4);
      let lum = 0;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) {
        const dist = Math.hypot(d[i] - bg[0], d[i + 1] - bg[1], d[i + 2] - bg[2]);
        const a = Math.max(0, Math.min(1, (dist - 28) / 70));
        d[i + 3] = Math.round(d[i + 3] * a);
        if (a > 0.6) {
          lum += (d[i] + d[i + 1] + d[i + 2]) / 3;
          n++;
        }
      }
      dim = n > 0 && lum / n < 70;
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
  return { c, dim };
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

/** Horarios del día para un profesional: todos los que trabaja (th) y cuáles siguen libres (ok). */
function daySlots(info: Info, k: string, pro: Pro | null, svcs: Svc[], busy: Busy[]) {
  const mine = svcs.filter((s) => !pro || s.staff.includes(pro.id) || !s.staff.length);
  const durs = [...new Set(mine.map((s) => s.duration))];
  const th = new Set<number>();
  const av = new Set<number>();
  for (const d of durs.length ? durs : [60]) {
    const base = { config: info.config, tz: info.tz, key: k, duration: d, staff: pro?.id ?? null, hours: pro?.hours ?? null };
    freeSlots({ ...base, busy: [] }).forEach((m) => th.add(m));
    freeSlots({ ...base, busy }).forEach((m) => av.add(m));
  }
  return [...th].sort((a, b) => a - b).map((m) => ({ m, ok: av.has(m) }));
}

async function draw(info: Info, k: string, pro: Pro | null, many: boolean, S: { m: number; ok: boolean }[]) {
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1920;
  const x = c.getContext("2d")!;
  const W = 1080;
  const H = 1920;
  const col = info.color;
  const P = fam("--font-head", "Poppins, system-ui, sans-serif");
  const SC = fam("--font-script", '"Segoe Script", cursive');
  const SR = fam("--font-display", "Georgia, serif");
  try {
    await Promise.race([Promise.all([`120px ${SC}`, `700 60px ${P}`, `600 40px ${P}`, `500 30px ${P}`, `italic 600 60px ${SR}`].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 3000))]);
  } catch {}
  const lg = await loadImg(info.logo);
  const glow = (b: number, gc?: string) => {
    x.shadowColor = b ? gc || rgba(col, 0.9) : "transparent";
    x.shadowBlur = b || 0;
  };
  // Fondo
  x.fillStyle = "#07060a";
  x.fillRect(0, 0, W, H);
  const rg = (cx: number, cy: number, r: number, cl: string) => {
    const q = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    q.addColorStop(0, cl);
    q.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = q;
    x.fillRect(0, 0, W, H);
  };
  rg(540, 700, 900, rgba(col, 0.22));
  rg(0, 0, 520, rgba(col, 0.4));
  rg(1080, 1920, 700, rgba(col, 0.4));
  rg(1080, 0, 420, rgba(col, 0.28));
  const swoosh = (pts: number[], wd: number, a: number) => {
    x.save();
    x.globalCompositeOperation = "lighter";
    for (let i = 0; i < 4; i++) {
      x.beginPath();
      x.moveTo(pts[0], pts[1]);
      x.bezierCurveTo(pts[2], pts[3] + i * 8, pts[4], pts[5] + i * 10, pts[6], pts[7] + i * 6);
      x.strokeStyle = i ? rgba(col, a * 0.35) : light(col, 0.75).replace("rgb", "rgba").replace(")", `,${a})`);
      x.lineWidth = wd * (i ? 3.5 : 1);
      glow(30);
      x.stroke();
    }
    x.restore();
    glow(0);
  };
  swoosh([-40, 260, 120, 90, 260, 30, 520, -20], 2.2, 0.9);
  swoosh([-40, 320, 160, 160, 300, 60, 600, 10], 1.4, 0.45);
  swoosh([1120, 1560, 960, 1760, 800, 1850, 560, 1960], 2.2, 0.9);
  swoosh([1120, 1640, 1000, 1800, 860, 1880, 640, 1990], 1.4, 0.45);
  // Logo (o el nombre de la tienda)
  let lb = 260;
  x.textAlign = "center";
  if (lg && lg.naturalWidth) {
    const k2 = Math.min(560 / lg.naturalWidth, 230 / lg.naturalHeight);
    const lw = lg.naturalWidth * k2;
    const lh = lg.naturalHeight * k2;
    const L = logoLayer(lg, lw, lh);
    x.save();
    if (L.dim) {
      x.shadowColor = "rgba(255,255,255,.85)";
      x.shadowBlur = 18;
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
    x.fillStyle = "#fff";
    glow(20);
    x.fillText(info.name, W / 2, 190);
    glow(0);
    lb = 220;
  }
  // Ícono de calendario
  const cal = (cx: number, cy: number, s: number, lw: number, cl: string, check: boolean) => {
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
  cal(icx, icy + isz * 0.03, isz, 3.5, "#fff", true);
  x.textAlign = "left";
  x.fillStyle = "#fff";
  glow(22, rgba(col, 0.9));
  x.fillText("Agenda", gx + isz + 34, base);
  glow(0);
  x.textAlign = "center";
  x.font = `italic 600 70px ${SR}`;
  const tw2 = x.measureText("de Turnos").width;
  const pw2 = tw2 + 110;
  const pt = base + Math.max(des, 24) + 22;
  const px2 = (W - pw2) / 2;
  const pg = x.createLinearGradient(px2, 0, px2 + pw2, 0);
  pg.addColorStop(0, rgba(col, 0.75));
  pg.addColorStop(1, rgba(col, 0.98));
  rr(x, px2, pt, pw2, 86, 43);
  x.fillStyle = pg;
  glow(28);
  x.fill();
  glow(0);
  x.strokeStyle = light(col, 0.7);
  x.lineWidth = 2.5;
  x.stroke();
  x.fillStyle = "#fff";
  x.fillText("de Turnos", W / 2, pt + 62);
  // Fecha
  const fy = pt + 86 + 64;
  const dl = longDay(k).toUpperCase();
  x.font = `500 38px ${P}`;
  const dw = x.measureText(dl).width;
  const dx = W / 2 + 30;
  x.fillText(dl, dx, fy);
  cal(dx - dw / 2 - 44, fy - 14, 44, 3.5, "#fff", true);
  x.strokeStyle = "rgba(255,255,255,.75)";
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
    x.fillStyle = light(col, 0.8);
    x.fillText("con " + pro.name, W / 2, fy + 66);
    y0 = fy + 96;
  }
  const L = S.slice(0, 24);
  if (!L.length) {
    x.font = `500 40px ${P}`;
    x.fillStyle = "rgba(255,255,255,.85)";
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
    rr(x, cx, cy, pw, ph, ph / 2);
    if (s.ok) {
      const g = x.createLinearGradient(cx, 0, cx + pw, 0);
      g.addColorStop(0, rgba(col, 0.75));
      g.addColorStop(1, rgba(col, 0.98));
      x.fillStyle = g;
      glow(22);
      x.fill();
      glow(0);
      x.strokeStyle = light(col, 0.65);
      x.lineWidth = 2.6;
      x.stroke();
    } else {
      const g = x.createLinearGradient(cx, 0, cx + pw, 0);
      g.addColorStop(0, "#2a2a2e");
      g.addColorStop(1, "#1a1a1d");
      x.fillStyle = g;
      x.fill();
      x.strokeStyle = "rgba(255,255,255,.18)";
      x.lineWidth = 2;
      x.stroke();
    }
    const my = cy + ph / 2;
    const cl = s.ok ? "#fff" : "rgba(255,255,255,.72)";
    clock(cx + 46, my, 17, cl);
    x.textAlign = "left";
    x.fillStyle = cl;
    x.font = `700 ${Math.round(ph * 0.58)}px ${P}`;
    x.fillText(hm(s.m), cx + 82, my + ph * 0.2);
    x.strokeStyle = s.ok ? "rgba(255,255,255,.55)" : "rgba(255,255,255,.3)";
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(cx + 250, my - ph * 0.26);
    x.lineTo(cx + 250, my + ph * 0.26);
    x.stroke();
    x.textAlign = "center";
    const lbl = s.ok ? "✅ Disponible" : "🔴 Reservado";
    let fz = Math.round(ph * 0.4);
    x.font = `600 ${fz}px ${P}`;
    while (x.measureText(lbl).width > 200 && fz > 16) {
      fz--;
      x.font = `600 ${fz}px ${P}`;
    }
    x.fillStyle = s.ok ? "#fff" : "rgba(255,255,255,.7)";
    x.fillText(lbl, cx + 356, my + ph * 0.14);
  });
  if (S.length > 24) {
    x.textAlign = "center";
    x.font = `400 28px ${P}`;
    x.fillStyle = "rgba(255,255,255,.75)";
    x.fillText("y más horarios en la página", W / 2, 1420);
  }
  // Botón «Reservá tu turno»
  const by = 1500;
  rr(x, 160, by, 760, 130, 65);
  const bg = x.createLinearGradient(160, 0, 920, 0);
  bg.addColorStop(0, rgba(col, 0.45));
  bg.addColorStop(1, rgba(col, 0.75));
  x.fillStyle = bg;
  glow(40);
  x.fill();
  glow(0);
  x.strokeStyle = light(col, 0.6);
  x.lineWidth = 4;
  glow(20);
  x.stroke();
  glow(0);
  cal(268, by + 70, 72, 5, "#fff", true);
  x.textAlign = "left";
  x.fillStyle = "#fff";
  let bz = 60;
  x.font = `600 ${bz}px ${P}`;
  while (x.measureText("Reservá tu turno").width > 490 && bz > 36) {
    bz -= 2;
    x.font = `600 ${bz}px ${P}`;
  }
  x.fillText("Reservá tu turno", 325, by + 65 + bz * 0.36);
  x.strokeStyle = "#fff";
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
    x.fillStyle = "rgba(255,255,255,.7)";
    x.fillText(`Seguinos en ${so.net}`, W / 2, 1700);
    x.font = `700 40px ${P}`;
    x.fillStyle = "#fff";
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
  const [opts] = useState(() => Array.from({ length: 7 }, (_, i) => dayKey(Date.now() + i * 864e5, info.tz)));

  // Datos base (profesionales y servicios) al abrir.
  useEffect(() => {
    if (!open || pros.length) return;
    const sb = createClient();
    Promise.all([
      sb.from("staff").select("id,name,hours,active").eq("business_id", info.bizId).eq("active", true).order("sort").order("created_at"),
      sb.from("items").select("duration_min,staff_id,staff_more,kind,price,active").eq("business_id", info.bizId).eq("active", true).eq("kind", "service"),
    ]).then(([st, it]) => {
      const ps = ((st.data ?? []) as Pro[]).map((p) => ({ id: p.id, name: p.name, hours: p.hours }));
      setPros(ps);
      setPro((cur) => cur || ps[0]?.id || "");
      setSvcs(
        (it.data ?? [])
          .filter((i) => Number(i.price) > 0)
          .map((i) => ({ duration: Number(i.duration_min) || 60, staff: [i.staff_id, ...((i.staff_more as string[] | null) ?? [])].filter(Boolean) as string[] })),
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
      const { data } = await sb.from("bookings").select("starts_at,ends_at,staff_id,status").eq("business_id", info.bizId).gte("ends_at", from).lt("starts_at", to).in("status", ["pendiente", "reservado", "bloqueado"]);
      const bz: Busy[] = (data ?? []).map((b) => ({ s: Date.parse(b.starts_at), e: Date.parse(b.ends_at), staff: b.staff_id }));
      const p = pros.find((x) => x.id === pro) ?? pros[0] ?? null;
      const c = await draw(info, day, p, pros.length > 1, daySlots(info, day, p, svcs, bz));
      if (off) return;
      c.style.cssText = "width:100%;height:auto;display:block;border-radius:14px";
      setImg(c);
      setBusy(false);
    }, 0);
    return () => {
      off = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, day, pro, pros, svcs]);

  useEffect(() => {
    const el = box.current;
    if (!el || !img) return;
    el.replaceChildren(img);
  }, [img]);

  const name = () => `Agenda ${pros.length > 1 ? (pros.find((x) => x.id === pro)?.name ?? "") + " " : ""}${day}.jpg`;
  const blob = () => new Promise<Blob | null>((r) => img?.toBlob(r, "image/jpeg", 0.95) ?? r(null));
  async function save() {
    const b = await blob();
    if (!b) return;
    const n = name();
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
  }
  async function share() {
    const b = await blob();
    if (!b) return;
    try {
      await navigator.share({ files: [new File([b], name(), { type: "image/jpeg" })] });
    } catch {}
  }
  const chip = (on: boolean) => `shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-semibold ${on ? "border-transparent [background:var(--metal)] text-[#17130b]" : "border-[var(--line)]"}`;
  const short = (k: string, i: number) => (i === 0 ? "Hoy" : i === 1 ? "Mañana" : longDay(k).split(" ").slice(0, 2).join(" "));

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={info.className ?? "flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--gold-line)] px-3 py-2.5 text-[13.5px] font-semibold"}>
        📸 Descargar agenda para historias
      </button>
      {open && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 p-3" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="card mx-auto max-w-md space-y-3 p-4">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setOpen(false)} className="chip !h-9 !px-3 text-[13px]">
                ← Volver
              </button>
              <b>📸 Agenda para historias</b>
            </div>
            <p className="muted text-[12.5px]">Una imagen lista para compartir con los horarios libres y los reservados del día (sin nombres de clientes).</p>
            {pros.length > 1 && (
              <>
                <p className="eyebrow">¿De quién es la agenda?</p>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {pros.map((p) => (
                    <button key={p.id} type="button" onClick={() => setPro(p.id)} className={chip(p.id === pro)}>
                      {p.name}
                    </button>
                  ))}
                </div>
              </>
            )}
            <p className="eyebrow">Día</p>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {opts.map((k, i) => (
                <button key={k} type="button" onClick={() => setDay(k)} className={chip(k === day)}>
                  {short(k, i)}
                </button>
              ))}
            </div>
            <div ref={box} className={busy ? "opacity-60" : ""}>
              <p className="muted py-10 text-center text-sm">Armando la imagen con los turnos reales…</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={save} disabled={!img} className="btn btn-primary !min-h-11">
                ⬇️ Descargar
              </button>
              {typeof navigator !== "undefined" && "canShare" in navigator && (
                <button type="button" onClick={share} disabled={!img} className="btn btn-outline !min-h-11">
                  📤 Compartir
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
