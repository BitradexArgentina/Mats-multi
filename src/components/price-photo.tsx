"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { suggestOld, upload } from "@/app/[slug]/admin/empezar/rows";
import { SHEET, readSheet, writeSheet } from "@/lib/sections";
import { doubts } from "@/lib/price-photo";

/** De dónde salió la ficha o la duración: de la lista, de la plantilla del rubro, de la IA o de la persona. */
type Src = "" | "lista" | "plantilla" | "ia" | "vos";
type Row = {
  nombre: string;
  precio: number | null;
  duracion_min: number | null;
  categoria: string;
  precio_anterior: number | null;
  fotos: string[];
  corta: string;
  descripcion: string;
  fsrc: Src;
  dsrc: Src;
  /** Categoría propuesta por la IA (se marca hasta que la persona la toque). */
  csrc?: Src;
};
type Ficha = { short: string; descr: string; dur: number | null; src: "plantilla" | "ia" | ""; cat?: string };
type Bulk = { id: string; url: string; to: number | null; busy?: boolean };
const money = (n: number) => `$${n.toLocaleString("es-AR")}`;

/** Redimensiona y pasa a JPEG. Lista de precios: entre 1200 y 1600 px (lo que mejor lee la IA). */
export async function toJpeg(file: File, min = 1200, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const side = Math.max(bmp.width, bmp.height);
  const k = Math.min(max / side, Math.max(1, min / side));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error("img"))), "image/jpeg", 0.85));
}

const numOrNull = (v: string) => {
  const n = Number(v.replace(/[^\d]/g, ""));
  return v.trim() === "" || !Number.isFinite(n) ? null : n;
};

const empty = (): Row => ({ nombre: "", precio: null, duracion_min: null, categoria: "", precio_anterior: null, fotos: [], corta: "", descripcion: "", fsrc: "", dsrc: "" });

/**
 * «📷 Cargar con una foto»: la IA lee 1 a 3 fotos de la lista de precios y arma una tarjeta por servicio con
 * precio, precio tachado sugerido, duración (de la lista o de la plantilla del rubro, «A confirmar»), ficha
 * sugerida y fotos (de a una o todas juntas, repartidas por la IA). Nada se guarda hasta «Cargar N servicios».
 */
export function PricePhoto({
  business,
  kind = "service",
  className = "",
  photos = true,
  maxPhotos = 2,
  rubro = "",
}: {
  business: string;
  kind?: "service" | "product";
  className?: string;
  photos?: boolean;
  maxPhotos?: number | null;
  rubro?: string;
}) {
  const router = useRouter();
  const inp = useRef<HTMLInputElement>(null);
  const bulkInp = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"pick" | "reading" | "table" | "saving" | "done">("pick");
  const [rows, setRows] = useState<Row[]>([]);
  // Con listas largas se muestra primero solo lo que hay que mirar; el resto ya está bien.
  const [showAll, setShowAll] = useState(false);
  const [bulk, setBulk] = useState<Bulk[]>([]);
  const [fichas, setFichas] = useState<"" | "busy" | "ok" | "fail">("");
  const [sorting, setSorting] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [left, setLeft] = useState<number | null>(null);
  const [done, setDone] = useState<[number, number]>([0, 0]);
  const word = kind === "product" ? "productos" : "servicios";
  const svc = kind === "service";
  const perItem = Math.min(8, Math.max(1, maxPhotos ?? 2));

  async function read(files: FileList | null) {
    const list = [...(files ?? [])].filter((f) => /^image\//.test(f.type)).slice(0, 3);
    if (!list.length) return;
    setErr("");
    setStep("reading");
    try {
      const fd = new FormData();
      fd.set("business", business);
      for (const f of list) fd.append("photo", await toJpeg(f), "lista.jpg");
      // Nunca más de 40 s esperando: si la IA no contesta, se avisa claro.
      const r = await fetch("/api/precios-foto", { method: "POST", body: fd, signal: AbortSignal.timeout(40_000) }).catch((e) => {
        throw new Error((e as Error).name === "TimeoutError" ? "La lectura tardó demasiado. Probá de nuevo o con una foto más nítida." : "No se pudo enviar la foto. Revisá tu conexión.");
      });
      const j = (await r.json().catch(() => ({}))) as { rows?: Pick<Row, "nombre" | "precio" | "duracion_min" | "categoria">[]; left?: number; error?: string };
      if (!r.ok || !j.rows) throw new Error(j.error || "No se pudo leer la foto.");
      if (typeof j.left === "number") setLeft(j.left);
      if (!j.rows.length) throw new Error("No encontramos servicios en la foto. Probá con una más nítida y derecha.");
      // Precio tachado sugerido (hasta 30% más, igual que en el asistente): se puede cambiar o borrar.
      const next = j.rows.map((x) => ({ ...empty(), ...x, precio_anterior: x.precio ? suggestOld(x.precio) : null, dsrc: (x.duracion_min ? "lista" : "") as Src }));
      setRows(next);
      setStep("table");
      void suggest(next);
    } catch (e) {
      setErr((e as Error).message);
      setStep("pick");
    } finally {
      if (inp.current) inp.current.value = "";
    }
  }

  /** Fichas y duraciones sugeridas (llegan unos segundos después; no pisan lo que la persona ya escribió). */
  async function suggest(base: Row[]) {
    setFichas("busy");
    try {
      const r = await fetch("/api/precios-foto/fichas", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ business, rubro, rows: base.slice(0, 60).map((x) => ({ nombre: x.nombre, duracion_min: x.duracion_min, categoria: x.categoria })) }),
        signal: AbortSignal.timeout(60_000),
      });
      const j = (await r.json()) as { fichas?: Ficha[] };
      const fs = j.fichas ?? [];
      setRows((rs) =>
        rs.map((x, i) => {
          const f = fs[i];
          if (!f || base[i]?.nombre !== x.nombre) return x;
          const out = { ...x };
          if (f.src && !x.corta && !x.descripcion) Object.assign(out, { corta: f.short, descripcion: f.descr, fsrc: f.src });
          if (svc && x.duracion_min === null && f.dur) Object.assign(out, { duracion_min: f.dur, dsrc: "plantilla" });
          if (!x.categoria.trim() && f.cat) Object.assign(out, { categoria: f.cat, csrc: "ia" });
          return out;
        }),
      );
      setFichas("ok");
    } catch {
      setFichas("fail");
    }
  }

  /** Fotos de trabajos todas juntas: se suben a la carpeta de la tienda y la IA propone a qué servicio va cada una. */
  async function addBulk(files: FileList | null) {
    const list = [...(files ?? [])].filter((f) => /^image\//.test(f.type)).slice(0, Math.max(0, 20 - bulk.length));
    if (bulkInp.current) bulkInp.current.value = "";
    if (!list.length) return setErr(bulk.length >= 20 ? "Ya subiste 20 fotos: borrá alguna para sumar otras." : "");
    setSorting(true);
    setErr("");
    // Cada foto aparece enseguida con su vista previa local; se sube y la IA la mira en segundo plano.
    const ids = list.map(() => Math.random().toString(36).slice(2));
    setBulk((b) => [...b, ...list.map((f, k) => ({ id: ids[k], url: URL.createObjectURL(f), to: null, busy: true }))]);
    try {
      const urls = await Promise.all(list.map((f) => upload(business, f).catch(() => "")));
      const small = await Promise.all(list.map((f) => toJpeg(f, 0, 448).catch(() => null)));
      const fd = new FormData();
      fd.set("business", business);
      fd.set("names", JSON.stringify(rows.map((r) => r.nombre)));
      const sent: number[] = [];
      list.forEach((_, k) => {
        if (urls[k] && small[k]) {
          fd.append("photo", small[k]!, "foto.jpg");
          sent.push(k);
        }
      });
      const r = sent.length ? await fetch("/api/precios-foto/fotos", { method: "POST", body: fd, signal: AbortSignal.timeout(60_000) }).catch(() => null) : null;
      const j = r ? ((await r.json().catch(() => ({}))) as { to?: (number | null)[] }) : {};
      const bad = list.length - list.filter((_, k) => urls[k]).length;
      if (bad) setErr(`No se pudieron subir ${bad} ${bad === 1 ? "foto" : "fotos"}. Probá con otras (JPG o PNG).`);
      setBulk((b) =>
        b
          .map((x) => {
            const k = ids.indexOf(x.id);
            if (k < 0) return x;
            if (!urls[k]) return null;
            const pos = sent.indexOf(k);
            return { id: x.id, url: urls[k], to: pos >= 0 ? (j.to?.[pos] ?? null) : null, busy: false };
          })
          .filter((x): x is Bulk => x !== null),
      );
    } finally {
      // Nunca queda una foto trabada en «Mirando la foto…».
      setBulk((b) => b.map((x) => (ids.includes(x.id) && x.busy ? { ...x, busy: false } : x)));
      setSorting(false);
    }
  }

  /** Fotos finales de cada renglón: las subidas de a una y las del lote asignadas, hasta lo que permite el plan. */
  const photosOf = (i: number) => [...rows[i].fotos, ...bulk.filter((b) => b.to === i && !b.busy && b.url.startsWith("http")).map((b) => b.url)].slice(0, perItem);

  async function save() {
    const keep = rows.map((r, i) => ({ r, i })).filter(({ r }) => r.nombre.trim());
    if (!keep.length) return setErr("Dejá al menos un renglón con nombre.");
    if (svc) {
      const sin = keep.filter(({ r }) => !r.duracion_min);
      if (sin.length) return setErr(`Falta la duración en: ${sin.map(({ r }) => r.nombre).join(", ")}. Es lo que ocupa el turno en la agenda.`);
    }
    setErr("");
    setStep("saving");
    const r = await fetch("/api/precios-foto", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        business,
        kind,
        rows: keep.map(({ r: x, i }) => ({
          nombre: x.nombre.trim(),
          precio: x.precio,
          duracion_min: svc ? x.duracion_min : null,
          categoria: x.categoria.trim(),
          precio_anterior: x.precio_anterior,
          fotos: photos ? photosOf(i) : [],
          corta: x.corta.trim(),
          descripcion: x.descripcion.trim(),
        })),
      }),
    });
    const j = (await r.json().catch(() => ({}))) as { done?: number; total?: number; error?: string };
    if (!r.ok) {
      setErr(j.error || "No se pudieron guardar.");
      setStep("table");
      return;
    }
    setDone([j.done ?? 0, j.total ?? 0]);
    setStep("done");
    router.refresh();
  }

  const edit = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j !== i ? r : { ...r, ...patch })));
  const setFoto = (i: number, slot: number, url: string) =>
    setRows((rs) => rs.map((r, j) => (j !== i ? r : { ...r, fotos: (slot < r.fotos.length ? r.fotos.map((u, k) => (k === slot ? url : u)) : [...r.fotos, url]).filter(Boolean) })));
  const remove = (i: number) => {
    setRows((rs) => rs.filter((_, j) => j !== i));
    setBulk((b) => b.map((x) => ({ ...x, to: x.to === i ? null : x.to !== null && x.to > i ? x.to - 1 : x.to })));
  };
  const cell = "w-full rounded-lg border border-[var(--line)] bg-[var(--s1)] px-2.5 py-2 text-[14px] text-[var(--ink)]";
  const warn = "!border-amber-400/70 !bg-amber-400/[.06]";
  const lbl = "mb-0.5 block truncate text-[11px] text-[var(--soft)]";
  const n = rows.filter((r) => r.nombre.trim()).length;
  const dz = doubts(rows, svc);
  const nDoubt = dz.filter((d, i) => d.length && rows[i].nombre.trim()).length;
  const focus = !showAll && rows.length >= 8;
  const missingDur = svc ? rows.filter((r) => r.nombre.trim() && !r.duracion_min).length : 0;
  const toConfirm = svc ? rows.filter((r) => r.nombre.trim() && (r.dsrc === "plantilla" || !r.duracion_min)).length : 0;
  const close = () => {
    setOpen(false);
    setStep("pick");
    setRows([]);
    setBulk([]);
    setPick(null);
    setFichas("");
    setErr("");
  };

  return (
    <>
      {className ? (
        <button type="button" onClick={() => setOpen(true)} className={className}>
          📷 Cargar con una foto
        </button>
      ) : (
        <div className="card space-y-2.5 border-[var(--gold-line)] p-4">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl [background:var(--metal)] text-[20px]">📷</span>
            <div className="min-w-0 space-y-0.5">
              <b className="block text-[15px]">Cargá todos tus {word} con una foto</b>
              <p className="text-[12.5px] leading-snug text-[var(--soft)]">Sacale una foto a tu lista de precios: en segundos armamos cada {svc ? "servicio" : "producto"} con su precio, su ficha y su duración. Vos revisás, sumás fotos de tus trabajos y guardás.</p>
            </div>
          </div>
          <ol className="grid grid-cols-3 gap-1.5 text-center text-[11.5px] text-[var(--soft)]">
            <li className="rounded-xl border border-[var(--hair)] px-1.5 py-2">
              <b className="block text-[13px] text-[var(--ink)]">1</b>Foto de la lista
            </li>
            <li className="rounded-xl border border-[var(--hair)] px-1.5 py-2">
              <b className="block text-[13px] text-[var(--ink)]">2</b>Revisás y sumás fotos
            </li>
            <li className="rounded-xl border border-[var(--hair)] px-1.5 py-2">
              <b className="block text-[13px] text-[var(--ink)]">3</b>Guardás todo junto
            </li>
          </ol>
          <button type="button" onClick={() => setOpen(true)} className="btn btn-primary !min-h-12 w-full">
            📷 Cargar con una foto
          </button>
        </div>
      )}
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[200] overflow-y-auto overscroll-contain bg-black/85 sm:px-3 sm:pt-6" onClick={(e) => e.target === e.currentTarget && step !== "reading" && step !== "saving" && close()}>
            <div className="card mx-auto min-h-full max-w-2xl space-y-3 !rounded-none !border-x-0 !border-t-0 p-4 sm:min-h-0 sm:!rounded-t-2xl sm:!border-x sm:!border-t">
              <div className="sticky top-0 z-10 -mx-4 -mt-4 flex items-center gap-2 border-b border-[var(--hair)] bg-[#0d0b08]/95 px-4 pb-3 pt-[calc(env(safe-area-inset-top,0px)+12px)] backdrop-blur sm:rounded-t-2xl">
                <button type="button" onClick={close} disabled={step === "reading" || step === "saving"} className="chip !h-9 !px-3 text-[13px]">
                  ← Volver
                </button>
                <b>📷 Cargar {word} con una foto</b>
              </div>

              {step === "pick" && (
                <>
                  <p className="muted text-[13px]">Sacale una foto a tu lista de precios (o subí una captura). Podés subir hasta 3 fotos. Vas a poder revisar y corregir todo antes de guardar.</p>
                  <input ref={inp} type="file" accept="image/*" multiple className="hidden" onChange={(e) => read(e.target.files)} />
                  <button type="button" onClick={() => inp.current?.click()} className="btn btn-primary !min-h-12 w-full">
                    Elegir fotos (1 a 3)
                  </button>
                  <p className="muted text-center text-[11.5px]">Consejo: foto derecha, con buena luz y que se lean los precios.</p>
                </>
              )}

              {step === "reading" && <p className="py-10 text-center text-sm">Leyendo tu lista de precios… tarda unos segundos.</p>}

              {(step === "table" || step === "saving") && (
                <>
                  <p className="muted text-[13px]">
                    Revisá el nombre y el precio de cada uno, corregí lo que haga falta y borrá lo que no va. El precio tachado es una sugerencia (hasta 30% más): cambialo o borralo.
                    {svc && " La duración es lo que ocupa el turno en la agenda: las que dicen «A confirmar» las propusimos nosotros."}
                  </p>
                  {fichas === "busy" && <p className="text-[12.5px] text-[var(--pk)]">✍️ Preparando las fichas sugeridas…</p>}
                  {photos && (
                    <div className="space-y-2 rounded-2xl border border-dashed border-[var(--gold-line)] p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="min-w-0 flex-1 text-[12.5px] text-[var(--soft)]">¿Tenés fotos de tus trabajos? Subilas todas juntas (hasta 20) y te proponemos a qué servicio va cada una.</span>
                        <input ref={bulkInp} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addBulk(e.target.files)} />
                        <button type="button" onClick={() => bulkInp.current?.click()} disabled={sorting || step === "saving"} className="chip !h-9 shrink-0 !px-3 text-[13px] text-[var(--pk)]">
                          {sorting ? "Ordenando fotos…" : "📷 Subir fotos de trabajos"}
                        </button>
                      </div>
                      {bulk.length > 0 && (
                        <>
                          <p className="text-[11.5px] text-[var(--soft)]">Tocá una foto para elegir su servicio o borrarla. Las amarillas no tienen servicio y no se guardan.</p>
                          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                            {bulk.map((b, k) => (
                              <div key={b.id} className={`relative overflow-hidden rounded-xl border-2 ${b.busy ? "border-[var(--hair)]" : b.to === null ? "border-amber-400/80" : "border-emerald-400/70"}`}>
                                <button type="button" onClick={() => !b.busy && setPick(k)} disabled={b.busy} className="block w-full text-left" aria-label="Elegir servicio de esta foto">
                                  <img src={b.url} alt="" className="aspect-square w-full object-cover" />
                                  <span className={`block truncate px-1.5 py-1 text-[11px] ${b.to === null ? "text-amber-200" : "text-[var(--ink)]"}`}>
                                    {b.busy ? "Mirando…" : b.to === null ? "Elegí servicio" : rows[b.to]?.nombre || `${svc ? "Servicio" : "Producto"} ${b.to + 1}`}
                                  </span>
                                </button>
                                <button type="button" aria-label="Borrar foto" onClick={() => setBulk((all) => all.filter((x) => x.id !== b.id))} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/80 text-[12px] text-red-300">
                                  ✕
                                </button>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                  {missingDur > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-400/[.05] p-2.5 text-[12.5px]">
                      <span className="w-full text-amber-200">
                        Faltan {missingDur} {missingDur === 1 ? "duración" : "duraciones"}. Si duran lo mismo, ponelas de una vez (después podés cambiar cada una):
                      </span>
                      {[30, 45, 60, 90, 120].map((m) => (
                        <button key={m} type="button" onClick={() => setRows((rs) => rs.map((r) => (svc && r.nombre.trim() && !r.duracion_min ? { ...r, duracion_min: m, dsrc: "vos" } : r)))} className="chip !h-8 !px-3 text-[12.5px]">
                          {m} min
                        </button>
                      ))}
                    </div>
                  )}
                  {rows.length >= 8 && (
                    <div className="flex items-center gap-2 rounded-xl border border-[var(--gold-line)] bg-[color-mix(in_srgb,var(--pk)_6%,transparent)] p-2.5 text-[12.5px] leading-snug">
                      <span className="flex-1">
                        {nDoubt === 0 ? (
                          <>✓ Revisamos tus {rows.length} servicios y están todos completos. Si querés, miralos igual.</>
                        ) : (
                          <>
                            ✨ Para que no revises uno por uno: de tus {rows.length} servicios, <b>solo {nDoubt} tienen algo para corregir</b> (abajo te decimos qué). Los otros {rows.length - nDoubt} ya están listos.
                          </>
                        )}
                      </span>
                      <button type="button" onClick={() => setShowAll((v) => !v)} className="chip !h-8 shrink-0 !px-3 text-[12px]">
                        {focus ? `Ver todos (${rows.length})` : nDoubt ? `Solo los ${nDoubt} para mirar` : "Ocultar"}
                      </button>
                    </div>
                  )}
                  <div className="space-y-2.5">
                    {rows.map((r, i) => {
                      if (focus && !dz[i]?.length) return null;
                      const pct = r.precio && r.precio_anterior && r.precio_anterior > r.precio ? Math.round(((r.precio_anterior - r.precio) / r.precio_anterior) * 100) : 0;
                      const nFotos = photos ? photosOf(i).length : 0;
                      return (
                        <div key={i} className="card space-y-2.5 !rounded-2xl border-[var(--gold-line)] p-3.5 shadow-[0_6px_20px_rgba(0,0,0,.35)]">
                          <div className="flex items-center gap-2">
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full [background:var(--metal)] text-[13px] font-bold text-[#17130b]">{i + 1}</span>
                            <b className="min-w-0 flex-1 truncate text-[15px]">{r.nombre || "Sin nombre"}</b>
                            {nFotos > 0 && <span className="shrink-0 rounded-full border border-emerald-400/50 px-2 py-0.5 text-[11px] text-emerald-300">📷 {nFotos}</span>}
                            <button type="button" aria-label="Borrar" onClick={() => remove(i)} className="shrink-0 rounded-full border border-red-400/45 px-2.5 py-1 text-[12px] text-red-300">
                              🗑
                            </button>
                          </div>
                          {dz[i]?.length > 0 && <p className="text-[12px] text-amber-200">⚠️ {dz[i].join(" · ")}</p>}
                          <label className="block">
                            <span className={lbl}>Nombre</span>
                            <input value={r.nombre} onChange={(e) => edit(i, { nombre: e.target.value })} placeholder="Nombre" maxLength={120} className={cell} />
                          </label>
                          <div className={`grid gap-2 ${svc ? "grid-cols-3" : "grid-cols-2"}`}>
                            <label className="block min-w-0">
                              <span className={lbl}>Precio</span>
                              <input inputMode="numeric" value={r.precio ?? ""} onChange={(e) => edit(i, { precio: numOrNull(e.target.value) })} placeholder="$" className={cell} />
                            </label>
                            <label className="block min-w-0">
                              <span className={lbl}>Tachado</span>
                              <input inputMode="numeric" value={r.precio_anterior ?? ""} onChange={(e) => edit(i, { precio_anterior: numOrNull(e.target.value) })} placeholder="opcional" className={cell} />
                            </label>
                            {svc && (
                              <label className="block min-w-0">
                                <span className={`${lbl} ${r.dsrc === "plantilla" || !r.duracion_min ? "!text-amber-300" : ""}`}>{!r.duracion_min ? "Minutos (falta)" : r.dsrc === "plantilla" ? "Min · A confirmar" : "Minutos"}</span>
                                <input
                                  inputMode="numeric"
                                  value={r.duracion_min ?? ""}
                                  onChange={(e) => edit(i, { duracion_min: numOrNull(e.target.value), dsrc: "vos" })}
                                  placeholder="min"
                                  className={`${cell} ${r.dsrc === "plantilla" || !r.duracion_min ? warn : ""}`}
                                />
                              </label>
                            )}
                          </div>
                          {pct > 0 && (
                            <p className="text-[12px] text-emerald-300">
                              Tu cliente ve <s className="text-[var(--soft)]">{money(r.precio_anterior!)}</s> <b>{money(r.precio!)}</b> · ahorra {pct}%
                            </p>
                          )}
                          {svc && r.dsrc === "plantilla" && (
                            <button type="button" onClick={() => edit(i, { dsrc: "vos" })} className="chip !h-8 !px-3 text-[12px] text-amber-200">
                              ✓ Confirmar {r.duracion_min} min
                            </button>
                          )}
                          <label className="block">
                            <span className={lbl}>
                              Categoría <span className="text-[var(--soft)]">· agrupa tus {word} en la tienda (ej. {svc ? "Uñas, Cortes, Masajes" : "Cuidado, Accesorios"})</span>
                              {r.csrc === "ia" && <span className="text-[var(--pk)]"> · sugerida</span>}
                            </span>
                            <input value={r.categoria} onChange={(e) => edit(i, { categoria: e.target.value, csrc: "vos" })} list="pp-cats" placeholder={fichas === "busy" ? "Buscando la categoría…" : "Ej: Uñas"} maxLength={60} className={cell} />
                          </label>
                          <details className="rounded-xl border border-[var(--hair)] bg-[var(--s1)]/40 px-3 py-2 text-[12.5px]">
                            <summary className="cursor-pointer text-[13px] text-[var(--ink)]">
                              📝 Ficha{photos ? " y fotos" : ""}{" "}
                              {r.fsrc === "plantilla" || r.fsrc === "ia" ? <span className="text-[var(--pk)]">· sugerida, revisala</span> : fichas === "busy" ? <span className="text-[var(--soft)]">· preparando…</span> : <span className="text-[var(--soft)]">· opcional</span>}
                            </summary>
                            <FichaEdit
                              r={r}
                              onChange={(patch) => edit(i, patch)}
                              cell={cell}
                              lbl={lbl}
                              fotos={photos ? <RowFotos bizId={business} fotos={r.fotos} max={perItem} onSet={(slot, url) => setFoto(i, slot, url)} /> : null}
                            />
                          </details>
                        </div>
                      );
                    })}
                  </div>
                  <datalist id="pp-cats">
                    {[...new Set(rows.map((r) => r.categoria.trim()).filter(Boolean))].map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                  <button type="button" onClick={() => setRows((rs) => [...rs, empty()])} className="chip !h-9 text-[13px]">
                    + Agregar renglón
                  </button>
                  <div className="sticky bottom-0 z-10 -mx-4 -mb-4 space-y-1.5 border-t border-[var(--gold-line)] bg-[#0d0b08]/95 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-3 shadow-[0_-10px_30px_rgba(0,0,0,.55)] backdrop-blur">
                    <div className="flex items-center justify-center gap-1.5 text-[12px] text-[var(--soft)]">
                      <span>
                        <b className="text-[var(--ink)]">{n}</b> {n === 1 ? word.slice(0, -1) : word}
                      </span>
                      {photos && (
                        <span>
                          · <b className="text-[var(--ink)]">{rows.filter((_, i) => photosOf(i).length > 0).length}</b> con fotos
                        </span>
                      )}
                      {toConfirm > 0 && <span className="text-amber-200">· {toConfirm} {toConfirm === 1 ? "duración" : "duraciones"} en amarillo</span>}
                    </div>
                    {err && <p className="text-center text-[13px] leading-snug text-red-300">{err}</p>}
                    <button type="button" onClick={save} disabled={step === "saving" || sorting || !n} className="btn btn-primary !min-h-12 w-full">
                      {step === "saving" ? "Guardando…" : `${focus && nDoubt === 0 ? "Todo bien: c" : "C"}argar ${n} ${n === 1 ? word.slice(0, -1) : word}`}
                    </button>
                    {left !== null && <p className="muted text-center text-[11.5px]">Te quedan {left} lecturas de fotos hoy.</p>}
                  </div>
                </>
              )}

              {pick !== null && bulk[pick] && (
                <div className="fixed inset-0 z-[210] flex items-end bg-black/70 sm:items-center" onClick={(e) => e.target === e.currentTarget && setPick(null)}>
                  <div className="card mx-auto max-h-[80vh] w-full max-w-md space-y-2 overflow-y-auto !rounded-b-none p-4 sm:!rounded-2xl">
                    <div className="flex items-center gap-3">
                      <img src={bulk[pick].url} alt="" className="h-16 w-16 rounded-xl object-cover" />
                      <b className="min-w-0 flex-1 text-[15px]">¿De qué {svc ? "servicio" : "producto"} es esta foto?</b>
                    </div>
                    {rows.map((r, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setBulk((all) => all.map((x, k) => (k === pick ? { ...x, to: i } : x)));
                          setPick(null);
                        }}
                        className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-[14px] ${bulk[pick].to === i ? "border-[var(--pk)] text-[var(--pk)]" : "border-[var(--hair)]"}`}
                      >
                        <span className="w-6 shrink-0 text-[12px] text-[var(--soft)]">{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate">{r.nombre || `${svc ? "Servicio" : "Producto"} ${i + 1}`}</span>
                        {bulk[pick].to === i && <span>✓</span>}
                      </button>
                    ))}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setBulk((all) => all.map((x, k) => (k === pick ? { ...x, to: null } : x)));
                          setPick(null);
                        }}
                        className="chip !h-10 justify-center text-[13px]"
                      >
                        Sin servicio
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBulk((all) => all.filter((_, k) => k !== pick));
                          setPick(null);
                        }}
                        className="rounded-full border border-red-400/45 text-[13px] font-semibold text-red-300"
                      >
                        🗑 Borrar foto
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {step === "done" && (
                <div className="space-y-3 py-4 text-center">
                  <p className="text-[15px] font-semibold">✓ Listo: se cargaron {done[0]} {word}.</p>
                  {done[0] < done[1] && <p className="text-[13px] text-amber-200">No entraron {done[1] - done[0]} porque llegaste al límite de tu plan.</p>}
                  <button type="button" onClick={close} className="btn btn-primary !min-h-11 w-full">
                    Cerrar
                  </button>
                </div>
              )}
              {err && step !== "table" && step !== "saving" && <p className="text-center text-sm text-red-300">{err}</p>}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

/** Fotos de un servicio subidas de a una (opcionales; se achican a WebP y van a la carpeta de la tienda). */
function RowFotos({ bizId, fotos, max, onSet }: { bizId: string; fotos: string[]; max: number; onSet: (slot: number, url: string) => void }) {
  const [busy, setBusy] = useState(-1);
  const [err, setErr] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const slot = useRef(0);
  const slots = Math.min(2, max);
  async function onFile(f?: File) {
    if (!f) return;
    setBusy(slot.current);
    setErr(false);
    try {
      onSet(slot.current, await upload(bizId, f));
    } catch {
      setErr(true);
    } finally {
      setBusy(-1);
      if (ref.current) ref.current.value = "";
    }
  }
  return (
    <div className="flex items-center gap-3">
      {Array.from({ length: slots }, (_, i) => (
        <span key={i} className="relative shrink-0">
          <button
            type="button"
            disabled={busy >= 0 || i > fotos.length}
            onClick={() => {
              slot.current = Math.min(i, fotos.length);
              ref.current?.click();
            }}
            className="relative grid h-16 w-16 place-items-center overflow-hidden rounded-xl border border-dashed border-[var(--gold-line)] bg-[var(--s1)] disabled:opacity-40"
            aria-label={`Foto ${i + 1}`}
          >
            {fotos[i] ? <img src={fotos[i]} alt="" className="h-full w-full object-cover" /> : <span className="text-center text-[11px] leading-tight text-[var(--soft)]">📷<br />Foto {i + 1}</span>}
            {busy === i && <span className="absolute inset-0 grid place-items-center bg-black/60 text-[10.5px]">Subiendo…</span>}
          </button>
          {fotos[i] && (
            <button type="button" aria-label="Quitar foto" onClick={() => onSet(i, "")} className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-black/80 text-[11px] text-red-300">
              ✕
            </button>
          )}
        </span>
      ))}
      <span className="min-w-0 flex-1 text-[12px] leading-snug text-[var(--soft)]">{err ? <span className="text-red-300">No se pudo subir. Probá con otra imagen.</span> : "Opcional. Ideal cuadradas, fotos reales de tu trabajo."}</span>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
    </div>
  );
}

/** Alto del cuadro según el texto, para leer la ficha entera sin desplazarse dentro. */
const fit = (t: string) => Math.min(12, Math.max(3, t.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 34)), 0)));

/** Ficha del servicio con los mismos puntos que Servicios → editar → «Ficha completa» (lib/sections.ts). */
function FichaEdit({ r, onChange, cell, lbl, fotos }: { r: Row; onChange: (p: Partial<Row>) => void; cell: string; lbl: string; fotos: React.ReactNode }) {
  const { text, sheet } = readSheet(r.descripcion);
  const mark = (): Src => (r.fsrc === "plantilla" || r.fsrc === "ia" ? r.fsrc : "vos");
  const put = (t: string, sh: Record<string, string>) => onChange({ descripcion: writeSheet(t, sh), fsrc: mark() });
  return (
    <div className="mt-2.5 space-y-2.5">
      {(r.fsrc === "plantilla" || r.fsrc === "ia") && (
        <p className="rounded-lg border border-[var(--gold-line)] bg-[color-mix(in_srgb,var(--pk)_6%,transparent)] px-2.5 py-2 text-[12px] text-[var(--soft)]">
          {r.fsrc === "plantilla"
            ? "✨ Ficha tomada de un servicio parecido de nuestras plantillas. Revisá que coincida con lo que hacés, sobre todo los cuidados."
            : "✨ Ficha sugerida por la IA. Leela y ajustá lo que no sea igual en tu negocio, sobre todo los cuidados."}
        </p>
      )}
      <label className="block">
        <span className={lbl}>Frase corta (se ve en la lista)</span>
        <input value={r.corta} onChange={(e) => onChange({ corta: e.target.value, fsrc: mark() })} maxLength={120} placeholder="Ej: Uñas prolijas y resistentes 💅" className={cell} />
      </label>
      <label className="block">
        <span className={lbl}>Descripción</span>
        <textarea value={text} onChange={(e) => put(e.target.value, sheet)} maxLength={1000} rows={fit(text)} placeholder="En qué consiste y para quién es ideal" className={cell} />
      </label>
      {SHEET.filter((f) => f.k !== "contra").map((f) => (
        <label key={f.k} className="block">
          <span className={lbl}>{f.t}</span>
          <textarea value={sheet[f.k] ?? ""} onChange={(e) => put(text, { ...sheet, [f.k]: e.target.value })} maxLength={600} rows={fit(sheet[f.k] ?? "")} placeholder={f.ph} className={cell} />
        </label>
      ))}
      {fotos}
    </div>
  );
}
