"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState } from "react";
import { shrink } from "@/components/image-upload";
import { createClient } from "@/lib/supabase/client";

/**
 * Nombre, logo y banner en un paso. Si el negocio no tiene logo, se generan 6 estilos con su nombre;
 * el banner se arma con una foto del rubro y el nombre encima. Todo se dibuja en el navegador
 * (no gasta servidor) y se guarda como WebP liviano en la carpeta de la tienda.
 */
type Props = {
  businessId: string;
  name: string;
  color: string;
  logo?: string;
  cover?: string;
  photos: { url: string; label: string }[];
  /** Acción del paso (guarda y pasa al siguiente). */
  action: (f: FormData) => Promise<void>;
};

const STYLES = [
  { key: "elegante", label: "Elegante" },
  { key: "firma", label: "Firma" },
  { key: "moderna", label: "Moderna" },
  { key: "monograma", label: "Monograma" },
  { key: "revista", label: "Revista" },
  { key: "sello", label: "Sello" },
] as const;
type StyleKey = (typeof STYLES)[number]["key"];

/** Familia real de una fuente de la web (next/font la publica en una variable CSS). */
function fam(v: string, fb: string) {
  if (typeof document === "undefined") return fb;
  const f = getComputedStyle(document.body).getPropertyValue(v).trim();
  return f ? `${f}, ${fb}` : fb;
}
const initials = (n: string) =>
  n
    .split(/\s+/)
    .filter((w) => /^[\p{L}\d]/u.test(w) && !/^(de|del|la|el|y|&)$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "M";

/** Texto con separación de letras (canvas no siempre la soporta). */
function spaced(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, sp: number) {
  const w = [...t].reduce((a, ch) => a + ctx.measureText(ch).width + sp, -sp);
  let cx = x - w / 2;
  ctx.textAlign = "left";
  for (const ch of t) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + sp;
  }
  ctx.textAlign = "center";
  return w;
}
function spacedWidth(ctx: CanvasRenderingContext2D, t: string, sp: number) {
  return [...t].reduce((a, ch) => a + ctx.measureText(ch).width + sp, -sp);
}
/** Tamaño de letra para que el texto entre en `max` px de ancho. */
function fit(ctx: CanvasRenderingContext2D, font: (px: number) => string, t: string, max: number, start: number, sp = 0) {
  let px = start;
  for (; px > 18; px -= 4) {
    ctx.font = font(px);
    if ((sp ? spacedWidth(ctx, t, sp * px) : ctx.measureText(t).width) <= max) break;
  }
  return px;
}

/** Dibuja un logo (fondo transparente, 1200 × 480) y lo recorta a su contenido. */
function drawLogo(style: StyleKey, name: string, color: string) {
  const c = document.createElement("canvas");
  c.width = 1200;
  c.height = 480;
  const ctx = c.getContext("2d")!;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  const W = 1100;
  const cx = 600;
  const t = name.trim() || "Tu negocio";
  const disp = fam("--font-display", "Georgia, serif");
  const script = fam("--font-script", "cursive");
  const mont = fam("--font-montserrat", "sans-serif");
  const bod = fam("--font-bodoni", "serif");
  const pop = fam("--font-head", "sans-serif");
  if (style === "elegante") {
    const up = t.toUpperCase();
    const px = fit(ctx, (p) => `700 ${p}px ${disp}`, up, W, 150, 0.12);
    ctx.font = `700 ${px}px ${disp}`;
    spaced(ctx, up, cx, 240, px * 0.12);
  } else if (style === "firma") {
    const px = fit(ctx, (p) => `400 ${p}px ${script}`, t, W, 210);
    ctx.font = `400 ${px}px ${script}`;
    ctx.fillText(t, cx, 250);
  } else if (style === "moderna") {
    const up = t.toUpperCase();
    const px = fit(ctx, (p) => `700 ${p}px ${mont}`, up, W, 130, 0.06);
    ctx.font = `700 ${px}px ${mont}`;
    spaced(ctx, up, cx, 240, px * 0.06);
  } else if (style === "monograma") {
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, 160, 125, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = `700 120px ${bod}`;
    ctx.fillText(initials(t), cx, 168);
    const up = t.toUpperCase();
    const px = fit(ctx, (p) => `600 ${p}px ${mont}`, up, W, 64, 0.2);
    ctx.font = `600 ${px}px ${mont}`;
    spaced(ctx, up, cx, 370, px * 0.2);
  } else if (style === "revista") {
    const px = fit(ctx, (p) => `700 ${p}px ${bod}`, t, W - 80, 150);
    ctx.font = `700 ${px}px ${bod}`;
    const w = ctx.measureText(t).width;
    ctx.fillText(t, cx, 240);
    ctx.fillRect(cx - w / 2, 240 - px * 0.72, w, 5);
    ctx.fillRect(cx - w / 2, 240 + px * 0.66, w, 5);
  } else {
    const up = t.toUpperCase();
    const px = fit(ctx, (p) => `700 ${p}px ${pop}`, up, W - 160, 110, 0.04);
    ctx.font = `700 ${px}px ${pop}`;
    const w = spacedWidth(ctx, up, px * 0.04);
    const h = px * 1.9;
    const r = h / 2;
    const x = cx - w / 2 - 70;
    const y = 240 - h / 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w + 140, h, r);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    spaced(ctx, up, cx, 244, px * 0.04);
  }
  return trim(c);
}

/** Recorta los bordes transparentes (así el logo se ve grande en la tienda). */
function trim(c: HTMLCanvasElement) {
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
  const pad = 16;
  const out = document.createElement("canvas");
  out.width = Math.min(width, x1 - x0 + pad * 2);
  out.height = Math.min(height, y1 - y0 + pad * 2);
  out.getContext("2d")!.drawImage(c, x0 - pad, y0 - pad, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((ok, ko) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => ok(i);
    i.onerror = ko;
    i.src = src;
  });

/** Banner 1600 × 900: foto del rubro (o la suya), oscurecida, con el nombre en el centro. */
async function drawBanner(src: string, name: string, withName: boolean) {
  const c = document.createElement("canvas");
  c.width = 1600;
  c.height = 900;
  const ctx = c.getContext("2d")!;
  const img = await loadImg(src);
  const k = Math.max(c.width / img.width, c.height / img.height);
  const w = img.width * k;
  const h = img.height * k;
  ctx.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
  if (withName) {
    const g = ctx.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, "rgba(0,0,0,.25)");
    g.addColorStop(0.5, "rgba(0,0,0,.45)");
    g.addColorStop(1, "rgba(0,0,0,.6)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    const disp = fam("--font-display", "Georgia, serif");
    const t = name.trim() || "Tu negocio";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "rgba(0,0,0,.45)";
    ctx.shadowBlur = 24;
    const px = fit(ctx, (p) => `700 ${p}px ${disp}`, t, 1200, 170);
    ctx.font = `700 ${px}px ${disp}`;
    ctx.fillText(t, 800, 430);
    ctx.shadowBlur = 0;
    ctx.font = `600 34px ${fam("--font-montserrat", "sans-serif")}`;
    spaced(ctx, "RESERVÁ TU TURNO ONLINE", 800, 430 + px * 0.62 + 30, 6);
  }
  return c;
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error("img"))), "image/webp", 0.88));

async function upload(businessId: string, blob: Blob) {
  const sb = createClient();
  const path = `${businessId}/marca/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.webp`;
  const { error } = await sb.storage.from("media").upload(path, blob, { contentType: "image/webp", cacheControl: "31536000" });
  if (error) throw error;
  return sb.storage.from("media").getPublicUrl(path).data.publicUrl;
}

export function BrandMaker({ businessId, name: name0, color: color0, logo, cover, photos, action }: Props) {
  const ownLogo = !!logo && !logo.startsWith("/brand/");
  const ownCover = !!cover && !cover.startsWith("/brand/");
  const [name, setName] = useState(name0);
  const [color, setColor] = useState(color0);
  const [logoMode, setLogoMode] = useState<"keep" | "gen" | "up">(ownLogo ? "keep" : "gen");
  const [style, setStyle] = useState<StyleKey>("elegante");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [coverMode, setCoverMode] = useState<"keep" | "gen" | "up">(ownCover ? "keep" : "gen");
  const [photo, setPhoto] = useState(photos[0]?.url ?? "");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [withName, setWithName] = useState(true);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [bannerPrev, setBannerPrev] = useState("");
  const [fontsOk, setFontsOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const logoIn = useRef<HTMLInputElement>(null);
  const coverIn = useRef<HTMLInputElement>(null);
  const photoUrl = useMemo(() => (photoFile ? URL.createObjectURL(photoFile) : photo), [photoFile, photo]);

  // Las fuentes de los estilos se cargan una vez (si no, el primer dibujo sale con la letra común).
  useEffect(() => {
    const fams = ["--font-display", "--font-script", "--font-montserrat", "--font-bodoni", "--font-head"].map((v) => fam(v, "serif"));
    Promise.all(fams.flatMap((f) => [document.fonts.load(`700 60px ${f}`), document.fonts.load(`400 60px ${f}`), document.fonts.load(`600 60px ${f}`)]))
      .catch(() => null)
      .finally(() => setFontsOk(true));
  }, []);

  useEffect(() => {
    if (!fontsOk || logoMode !== "gen") return;
    const t = setTimeout(() => setPreviews(Object.fromEntries(STYLES.map((s) => [s.key, drawLogo(s.key, name, color).toDataURL("image/png")]))), 150);
    return () => clearTimeout(t);
  }, [fontsOk, logoMode, name, color]);

  useEffect(() => {
    if (!fontsOk || coverMode !== "gen" || !photoUrl) return;
    let live = true;
    const t = setTimeout(() => {
      drawBanner(photoUrl, name, withName)
        .then((c) => live && setBannerPrev(c.toDataURL("image/jpeg", 0.7)))
        .catch(() => live && setBannerPrev(""));
    }, 200);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [fontsOk, coverMode, photoUrl, name, withName]);

  async function save() {
    const f = form.current;
    if (!f) return;
    setBusy(true);
    setErr("");
    try {
      let logoUrl = ownLogo ? logo! : "";
      if (logoMode === "gen") logoUrl = await upload(businessId, await toBlob(drawLogo(style, name, color)));
      if (logoMode === "up" && logoFile) logoUrl = await upload(businessId, await shrink(logoFile, 900));
      let coverUrl = ownCover ? cover! : "";
      if (coverMode === "gen" && photoUrl) coverUrl = await upload(businessId, await toBlob(await drawBanner(photoUrl, name, withName)));
      if (coverMode === "up" && photoFile) coverUrl = await upload(businessId, await shrink(photoFile, 2200));
      (f.elements.namedItem("logo") as HTMLInputElement).value = logoUrl;
      (f.elements.namedItem("cover") as HTMLInputElement).value = coverUrl;
      f.requestSubmit();
    } catch {
      setErr("No se pudo guardar la imagen. Revisá tu conexión y probá de nuevo.");
      setBusy(false);
    }
  }

  const tab = (on: boolean) => `chip !h-10 ${on ? "border-[var(--pk)] text-[var(--pk)]" : ""}`;
  const fieldCls = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";

  return (
    <form ref={form} action={action} className="space-y-5">
      <input type="hidden" name="logo" />
      <input type="hidden" name="cover" />
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <label className="block space-y-1 text-sm">
          <span className="muted">Nombre del negocio (así lo ven tus clientes)</span>
          <input name="name" value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} required className={fieldCls} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="muted">Tu color</span>
          <input name="primary" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-[46px] w-full min-w-24 cursor-pointer rounded-xl border border-[var(--line)] bg-[var(--s1)] p-1" />
        </label>
      </div>

      <section className="space-y-3">
        <b className="block">Tu logo</b>
        <div className="flex flex-wrap gap-2 text-sm">
          {ownLogo && (
            <button type="button" onClick={() => setLogoMode("keep")} className={tab(logoMode === "keep")}>
              Dejar el que tengo
            </button>
          )}
          <button type="button" onClick={() => setLogoMode("gen")} className={tab(logoMode === "gen")}>
            ✨ Crear uno con mi nombre
          </button>
          <button type="button" onClick={() => (setLogoMode("up"), logoIn.current?.click())} className={tab(logoMode === "up")}>
            📤 Subir mi logo
          </button>
        </div>
        <input ref={logoIn} type="file" accept="image/*" className="hidden" onChange={(e) => (setLogoFile(e.target.files?.[0] ?? null), setLogoMode("up"))} />
        {logoMode === "keep" && ownLogo && <img src={logo} alt="" className="h-20 max-w-full rounded-xl bg-black/40 object-contain p-2" />}
        {logoMode === "up" && (logoFile ? <img src={URL.createObjectURL(logoFile)} alt="" className="h-20 max-w-full rounded-xl bg-black/40 object-contain p-2" /> : <p className="muted text-[13px]">Elegí la imagen de tu logo (mejor PNG con fondo transparente).</p>)}
        {logoMode === "gen" && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STYLES.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setStyle(s.key)}
                className={`grid gap-1 rounded-xl border p-2 text-left ${style === s.key ? "border-[var(--pk)] bg-[color-mix(in_srgb,var(--pk)_10%,transparent)]" : "border-[var(--hair)]"}`}
              >
                <span className="grid h-20 place-items-center rounded-lg bg-[#0d0c0a] p-2">{previews[s.key] ? <img src={previews[s.key]} alt="" className="max-h-full max-w-full object-contain" /> : <span className="muted text-xs">…</span>}</span>
                <small className={style === s.key ? "text-[var(--pk)]" : "muted"}>{style === s.key ? "✓ " : ""}{s.label}</small>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <b className="block">Tu banner (la foto grande de arriba)</b>
        <div className="flex flex-wrap gap-2 text-sm">
          {ownCover && (
            <button type="button" onClick={() => setCoverMode("keep")} className={tab(coverMode === "keep")}>
              Dejar el que tengo
            </button>
          )}
          <button type="button" onClick={() => setCoverMode("gen")} className={tab(coverMode === "gen")}>
            ✨ Armarlo con una foto
          </button>
          <button type="button" onClick={() => (setCoverMode("up"), coverIn.current?.click())} className={tab(coverMode === "up")}>
            📤 Subir mi banner listo
          </button>
        </div>
        <input
          ref={coverIn}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setPhotoFile(f);
          }}
        />
        {coverMode === "keep" && ownCover && <img src={cover} alt="" className="aspect-video w-full rounded-xl object-cover" />}
        {coverMode === "up" && (photoFile ? <img src={photoUrl} alt="" className="aspect-video w-full rounded-xl object-cover" /> : <p className="muted text-[13px]">Ideal 1600 × 900 px, horizontal, con lo importante en el centro.</p>)}
        {coverMode === "gen" && (
          <div className="space-y-2">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {photos.map((p) => (
                <button key={p.url} type="button" onClick={() => (setPhoto(p.url), setPhotoFile(null))} className={`shrink-0 overflow-hidden rounded-lg border-2 ${photo === p.url && !photoFile ? "border-[var(--pk)]" : "border-transparent"}`} title={p.label}>
                  <img src={p.url} alt={p.label} className="h-14 w-24 object-cover" />
                </button>
              ))}
              <button type="button" onClick={() => coverIn.current?.click()} className={`chip !h-14 shrink-0 !px-3 text-[12px] ${photoFile ? "border-[var(--pk)] text-[var(--pk)]" : ""}`}>
                📷 Usar una foto mía
              </button>
            </div>
            {bannerPrev ? <img src={bannerPrev} alt="" className="aspect-video w-full rounded-xl object-cover" /> : <div className="grid aspect-video w-full place-items-center rounded-xl bg-[var(--s1)] text-sm text-[var(--soft)]">Armando tu banner…</div>}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={withName} onChange={(e) => setWithName(e.target.checked)} className="h-5 w-5 accent-[var(--pk)]" /> Poner mi nombre sobre la foto
            </label>
          </div>
        )}
      </section>

      {err && <p className="text-[13px] text-red-300">{err}</p>}
      <button type="button" onClick={save} disabled={busy} className="btn btn-primary !min-h-12">
        {busy ? "Guardando…" : "Guardar y seguir →"}
      </button>
    </form>
  );
}
