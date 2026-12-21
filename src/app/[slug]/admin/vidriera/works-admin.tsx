"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Work = { url: string; caption?: string; t?: "v"; po?: string; svc?: string };
const MAX = 16;
const VSEC = 10;
const VMAX = 4 * 1048576;

/** Achica el video en el navegador (igual que Luciana: 720 px, ~1,3 Mbps). */
function vcomp(v: HTMLVideoElement, onPct: (n: number) => void): Promise<Blob> {
  return new Promise((res, rej) => {
    const MR = window.MediaRecorder;
    if (!MR || !("captureStream" in HTMLCanvasElement.prototype)) return rej(new Error("NOSUP"));
    const mt = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((t) => MR.isTypeSupported(t));
    if (!mt) return rej(new Error("NOSUP"));
    const W = v.videoWidth,
      H = v.videoHeight,
      k = Math.min(1, 720 / Math.max(W, H));
    const c = document.createElement("canvas");
    c.width = Math.max(2, Math.round((W * k) / 2) * 2);
    c.height = Math.max(2, Math.round((H * k) / 2) * 2);
    const x = c.getContext("2d")!;
    const ch: Blob[] = [];
    let rec: MediaRecorder;
    try {
      rec = new MR((c as HTMLCanvasElement & { captureStream: (n: number) => MediaStream }).captureStream(30), { mimeType: mt, videoBitsPerSecond: 1300000 });
    } catch {
      return rej(new Error("NOSUP"));
    }
    rec.ondataavailable = (e) => e.data?.size && ch.push(e.data);
    rec.onstop = () => {
      const o = new Blob(ch, { type: mt.split(";")[0] });
      if (o.size) res(o);
      else rej(new Error("VACIO"));
    };
    const tt = v.duration || VSEC;
    const tick = () => {
      x.drawImage(v, 0, 0, c.width, c.height);
      if (v.ended) return;
      onPct(Math.min(99, Math.round((v.currentTime / tt) * 100)));
      requestAnimationFrame(tick);
    };
    v.onended = () => {
      x.drawImage(v, 0, 0, c.width, c.height);
      setTimeout(() => rec.state !== "inactive" && rec.stop(), 150);
    };
    v.currentTime = 0;
    v.play()
      .then(() => {
        rec.start(500);
        tick();
      })
      .catch(() => rej(new Error("PLAY")));
  });
}

/** «Nuestros trabajos» en el panel: igual que Luciana (fotos y videos de 10 s, orden con flechas, servicio de cada foto y frase de confianza). */
export function WorksAdmin({ businessId, initial, pro, services }: { businessId: string; initial: Work[]; pro: string; services: { id: string; name: string }[] }) {
  const [list, setList] = useState<Work[]>(initial.slice(0, MAX));
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function up(blob: Blob, ext: string) {
    const sb = createClient();
    const path = `${businessId}/trabajos/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const { error } = await sb.storage.from("media").upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
    if (error) throw error;
    return sb.storage.from("media").getPublicUrl(path).data.publicUrl;
  }

  async function addPhoto(f?: File) {
    if (!f) return;
    if (list.length >= MAX) return setMsg(`Ya hay ${MAX} trabajos. Borrá uno para subir otro.`);
    if (!f.type.startsWith("image/")) return setMsg("Elegí una foto (JPG, PNG o WebP).");
    if (f.size > 15 * 1048576) return setMsg("La foto pesa más de 15 MB. Elegí una más liviana.");
    setBusy(true);
    setMsg("Subiendo foto…");
    try {
      const bmp = await createImageBitmap(f);
      const s = Math.min(1, 1080 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * s);
      c.height = Math.round(bmp.height * s);
      c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
      const b = await new Promise<Blob>((ok, ko) => c.toBlob((x) => (x ? ok(x) : ko(new Error())), "image/jpeg", 0.82));
      const url = await up(b, "jpg");
      setList((L) => [...L, { url, caption: "" }]);
      setMsg("Foto agregada ✓ Tocá «Guardar vidriera» para publicarla.");
    } catch {
      setMsg("No se pudo subir la foto. Probá de nuevo.");
    }
    setBusy(false);
  }

  function addVideo(f?: File) {
    if (!f) return;
    if (list.length >= MAX) return setMsg(`Ya hay ${MAX} trabajos. Borrá uno para subir otro.`);
    if (!f.type.startsWith("video/")) return setMsg("Elegí un video (MP4 o MOV).");
    if (f.size > 80 * 1048576) return setMsg("El video pesa más de 80 MB. Recortalo a 10 segundos.");
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    v.playsInline = true;
    v.onloadedmetadata = async () => {
      if (v.duration > VSEC + 0.5) return setMsg(`El video dura ${Math.round(v.duration)} segundos. El máximo es ${VSEC}. Recortalo en el celular y volvé a subirlo.`);
      setBusy(true);
      let b: Blob = f;
      try {
        if (f.size > VMAX || !/mp4|webm/.test(f.type)) b = await vcomp(v, (n) => setMsg(`Optimizando video… ${n}%`));
      } catch (e) {
        setBusy(false);
        return setMsg((e as Error).message === "NOSUP" ? "Tu navegador no puede optimizar videos. Subí uno MP4 de hasta 4 MB." : "No se pudo optimizar el video. Probá con otro.");
      }
      if (b.size > VMAX) {
        setBusy(false);
        return setMsg(`El video sigue pesando ${(b.size / 1048576).toFixed(1)} MB (máximo 4). Probá con uno más corto.`);
      }
      let po = "";
      try {
        v.currentTime = Math.min(0.5, (v.duration || 1) / 2);
        await new Promise((r) => {
          v.onseeked = r;
          setTimeout(r, 1500);
        });
        const c = document.createElement("canvas"),
          k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
        c.width = Math.round(v.videoWidth * k);
        c.height = Math.round(v.videoHeight * k);
        c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
        const pb = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.8));
        if (pb) po = await up(pb, "jpg");
      } catch {}
      setMsg("Subiendo video…");
      try {
        const url = await up(b, /webm/.test(b.type) ? "webm" : "mp4");
        setList((L) => [...L, { url, t: "v", po, caption: "" }]);
        setMsg("Video agregado ✓ Tocá «Guardar vidriera» para publicarlo.");
      } catch {
        setMsg("No se pudo subir el video. Probá de nuevo.");
      }
      setBusy(false);
    };
    v.onerror = () => setMsg("No se pudo leer el video. Usá MP4 o MOV.");
    v.src = URL.createObjectURL(f);
  }

  const set = (i: number, p: Partial<Work>) => setList((L) => L.map((w, j) => (j === i ? { ...w, ...p } : w)));
  const move = (i: number, d: number) =>
    setList((L) => {
      const j = i + d;
      if (j < 0 || j >= L.length) return L;
      const n = [...L];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const f = "w-full rounded-lg border border-[var(--line)] bg-[var(--s1)] px-2 py-1.5 text-[12px] text-[var(--ink)]";

  return (
    <div className="space-y-3">
      <input type="hidden" name="works_json" value={JSON.stringify(list)} />
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">Frase de confianza (al lado del título)</span>
        <span className="muted block text-[12.5px]">Algo que dé seguridad para reservar. Máximo 90 letras.</span>
        <input name="wkpro" maxLength={90} defaultValue={pro} placeholder="Ej: Más de 6 años de experiencia · cientos de clientes cada año" className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]" />
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--hair)] bg-white/[.04] p-2.5 text-[12.5px] leading-snug">
          <b className="block text-[13px]">📷 Fotos</b>
          JPG, PNG o WebP · <b>vertical 4:5</b> (ideal 1080 × 1350 px) · hasta 15 MB. Se optimiza sola.
        </div>
        <div className="rounded-xl border border-[var(--hair)] bg-white/[.04] p-2.5 text-[12.5px] leading-snug">
          <b className="block text-[13px]">🎥 Videos</b>
          MP4 o MOV del celular · <b>vertical 9:16</b> (ideal 1080 × 1920) · <b>máximo 10 segundos</b> · se ve sin sonido. Se optimiza solo (queda en menos de 4 MB).
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <label className={`btn btn-primary !min-h-10 !w-auto cursor-pointer !px-4 !text-[13px] ${busy ? "pointer-events-none opacity-60" : ""}`}>
          + Subir foto
          <input type="file" accept="image/*" hidden onChange={(e) => (addPhoto(e.target.files?.[0]), (e.target.value = ""))} />
        </label>
        <label className={`btn btn-outline !min-h-10 !w-auto cursor-pointer !px-4 !text-[13px] ${busy ? "pointer-events-none opacity-60" : ""}`}>
          + Subir video
          <input type="file" accept="video/*" hidden onChange={(e) => (addVideo(e.target.files?.[0]), (e.target.value = ""))} />
        </label>
        <span className="muted self-center text-[12.5px]">
          {list.length} de {MAX}
        </span>
      </div>
      {msg && <p className="text-[13px] text-[var(--pk)]">{msg}</p>}
      {list.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2.5">
          {list.map((w, i) => (
            <div key={w.url} className="space-y-1.5">
              <div className="relative aspect-[9/14] overflow-hidden rounded-xl border border-[var(--hair)] bg-black">
                {w.t === "v" ? <video src={w.url} poster={w.po || undefined} muted playsInline preload="none" className="h-full w-full object-cover" /> : <img src={w.url} alt="" loading="lazy" className="h-full w-full object-cover" />}
                {w.t === "v" && <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-black/50 text-[9px]">▶</span>}
              </div>
              <input value={w.caption ?? ""} maxLength={60} placeholder="Texto (opcional)" onChange={(e) => set(i, { caption: e.target.value })} className={f} />
              <select value={w.svc ?? ""} onChange={(e) => set(i, { svc: e.target.value || undefined })} className={f}>
                <option value="">Servicio: ninguno</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <div className="flex gap-1">
                <button type="button" aria-label="Subir" disabled={!i} onClick={() => move(i, -1)} className="h-7 flex-1 rounded-lg border border-[var(--hair)] text-[13px] disabled:opacity-30">
                  ↑
                </button>
                <button type="button" aria-label="Bajar" disabled={i === list.length - 1} onClick={() => move(i, 1)} className="h-7 flex-1 rounded-lg border border-[var(--hair)] text-[13px] disabled:opacity-30">
                  ↓
                </button>
                <button type="button" aria-label="Borrar" onClick={() => confirm("¿Borrar este trabajo del carrusel?") && setList((L) => L.filter((_, j) => j !== i))} className="h-7 flex-1 rounded-lg border border-[var(--hair)] text-[13px] text-red-300">
                  🗑
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted text-center text-sm">Todavía no subiste trabajos.</p>
      )}
    </div>
  );
}
