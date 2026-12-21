"use client";

import { ColorPick } from "@/components/color-pick";
import { logoColors } from "@/lib/brand-ai";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState } from "react";
import { shrink } from "@/components/image-upload";
import { createClient } from "@/lib/supabase/client";
import { BANNER_STYLES, FONT_VARS, LOGO_STYLES, drawBanner, drawLogo, type BannerStyle, type LogoStyle } from "@/lib/brand-art";

function fam(v: string, fb: string) {
  const f = getComputedStyle(document.body).getPropertyValue(v).trim();
  return f ? `${f}, ${fb}` : fb;
}

/**
 * Nombre, logo y banner en un paso. Si el negocio no tiene logo, se generan 6 estilos con su nombre;
 * el banner se arma con una foto del rubro y el nombre encima. Todo se dibuja en el navegador
 * (no gasta servidor) y se guarda como WebP liviano en la carpeta de la tienda.
 */
type Props = {
  businessId: string;
  name: string;
  color: string;
  /** En prueba: colores sacados del logo. */
  beta?: boolean;
  logo?: string;
  cover?: string;
  photos: { url: string; label: string }[];
  /** Rubro elegido en el paso 1 (elige el emblema y la frase). */
  rubro?: string;
  /** Acción del paso (guarda y pasa al siguiente). */
  action: (f: FormData) => Promise<void>;
};

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error("img"))), "image/webp", 0.88));

async function upload(businessId: string, blob: Blob) {
  const sb = createClient();
  const path = `${businessId}/marca/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.webp`;
  const { error } = await sb.storage.from("media").upload(path, blob, { contentType: "image/webp", cacheControl: "31536000" });
  if (error) throw error;
  return sb.storage.from("media").getPublicUrl(path).data.publicUrl;
}

export function BrandMaker({ businessId, name: name0, color: color0, logo, cover, photos, rubro, action, beta }: Props) {
  const ownLogo = !!logo && !logo.startsWith("/brand/");
  const ownCover = !!cover && !cover.startsWith("/brand/");
  const [name, setName] = useState(name0);
  const [color, setColor] = useState(color0);
  const [logoMode, setLogoMode] = useState<"keep" | "gen" | "up">(ownLogo ? "keep" : "gen");
  const [style, setStyle] = useState<LogoStyle>("lujo");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [coverMode, setCoverMode] = useState<"keep" | "gen" | "up">(ownCover ? "keep" : "gen");
  const [photo, setPhoto] = useState(photos[0]?.url ?? "");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [withName, setWithName] = useState(true);
  const [bStyle, setBStyle] = useState<BannerStyle>("centro");
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [bannerPrev, setBannerPrev] = useState("");
  const [fontsOk, setFontsOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const logoIn = useRef<HTMLInputElement>(null);
  const coverIn = useRef<HTMLInputElement>(null);
  const photoUrl = useMemo(() => (photoFile ? URL.createObjectURL(photoFile) : photo), [photoFile, photo]);
  // Colores de tu logo (en prueba): se leen los píxeles del logo subido o del que ya tenía la tienda.
  const [logoPal, setLogoPal] = useState<{ src: string; c: string[] }>({ src: "", c: [] });
  const logoSrc = useMemo(() => (logoMode === "up" && logoFile ? URL.createObjectURL(logoFile) : logoMode === "keep" && ownLogo ? logo! : ""), [logoMode, logoFile, ownLogo, logo]);
  useEffect(() => {
    if (!beta || !logoSrc) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = c.height = 80;
        const x = c.getContext("2d")!;
        x.drawImage(img, 0, 0, 80, 80);
        setLogoPal({ src: logoSrc, c: logoColors(x.getImageData(0, 0, 80, 80).data) });
      } catch {
        setLogoPal({ src: logoSrc, c: [] });
      }
    };
    img.src = logoSrc;
  }, [beta, logoSrc]);
  const fromLogo = beta && logoSrc && logoPal.src === logoSrc ? logoPal.c : [];

  // Las fuentes de los estilos se cargan una vez (si no, el primer dibujo sale con la letra común).
  useEffect(() => {
    const fams = FONT_VARS.map((v) => fam(v, "serif"));
    Promise.all(fams.flatMap((f) => [document.fonts.load(`700 60px ${f}`), document.fonts.load(`400 60px ${f}`), document.fonts.load(`600 60px ${f}`)]))
      .catch(() => null)
      .finally(() => setFontsOk(true));
  }, []);

  useEffect(() => {
    if (!fontsOk || logoMode !== "gen") return;
    const t = setTimeout(() => setPreviews(Object.fromEntries(LOGO_STYLES.map((s) => [s.key, drawLogo(s.key, name, color, rubro).toDataURL("image/png")]))), 150);
    return () => clearTimeout(t);
  }, [fontsOk, logoMode, name, color, rubro]);

  useEffect(() => {
    if (!fontsOk || coverMode !== "gen" || !photoUrl) return;
    let live = true;
    const t = setTimeout(() => {
      drawBanner(photoUrl, name, withName, { style: bStyle, color, rubro })
        .then((c) => live && setBannerPrev(c.toDataURL("image/jpeg", 0.7)))
        .catch(() => live && setBannerPrev(""));
    }, 200);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [fontsOk, coverMode, photoUrl, name, withName, bStyle, color, rubro]);

  async function save() {
    const f = form.current;
    if (!f) return;
    setBusy(true);
    setErr("");
    try {
      let logoUrl = ownLogo ? logo! : "";
      if (logoMode === "gen") logoUrl = await upload(businessId, await toBlob(drawLogo(style, name, color, rubro)));
      if (logoMode === "up" && logoFile) logoUrl = await upload(businessId, await shrink(logoFile, 900));
      let coverUrl = ownCover ? cover! : "";
      if (coverMode === "gen" && photoUrl) coverUrl = await upload(businessId, await toBlob(await drawBanner(photoUrl, name, withName, { style: bStyle, color, rubro })));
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
      <div className="space-y-3">
        <label className="block space-y-1 text-sm">
          <span className="muted">Nombre del negocio (así lo ven tus clientes)</span>
          <input name="name" value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} required className={fieldCls} />
        </label>
        <ColorPick name="primary" value={color} onChange={setColor} title="Tu color" where="El color de los botones, los precios y los detalles de tu tienda (y de tu logo)." />
        {beta && fromLogo.length > 0 && (
          <div className="rounded-xl border border-[var(--gold-line)] p-2.5">
            <span className="muted block text-[12.5px]">✨ Colores de tu logo (ya ajustados para que se lean sobre negro). Tocá uno:</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {fromLogo.map((c) => (
                <button key={c} type="button" onClick={() => setColor(c)} aria-label={`Usar ${c}`} className={`h-10 w-10 rounded-full border-2 ${color.toLowerCase() === c ? "border-white" : "border-transparent"}`} style={{ background: c }} />
              ))}
            </div>
          </div>
        )}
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
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {LOGO_STYLES.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setStyle(s.key)}
                className={`grid gap-1 rounded-xl border p-2 text-left ${style === s.key ? "border-[var(--pk)] bg-[color-mix(in_srgb,var(--pk)_10%,transparent)]" : "border-[var(--hair)]"}`}
              >
                <span className="grid h-28 place-items-center rounded-lg bg-[radial-gradient(circle_at_50%_40%,#1c1915,#0a0908)] p-2.5">{previews[s.key] ? <img src={previews[s.key]} alt="" className="h-full w-full object-contain" /> : <span className="muted text-xs">…</span>}</span>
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
            <div className="flex flex-wrap gap-2 text-sm">
              {BANNER_STYLES.map((b) => (
                <button key={b.key} type="button" onClick={() => setBStyle(b.key)} className={tab(bStyle === b.key)}>
                  {bStyle === b.key ? "✓ " : ""}
                  {b.label}
                </button>
              ))}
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
