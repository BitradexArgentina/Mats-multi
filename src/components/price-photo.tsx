"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { suggestOld, upload } from "@/app/[slug]/admin/empezar/rows";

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
};
type Ficha = { short: string; descr: string; dur: number | null; src: "plantilla" | "ia" | "" };
type Bulk = { url: string; to: number | null; busy?: boolean };
const money = (n: number) => `$${n.toLocaleString("es-AR")}`;

/** Redimensiona y pasa a JPEG. Lista de precios: entre 1200 y 1600 px (lo que mejor lee la IA). */
async function toJpeg(file: File, min = 1200, max = 1600): Promise<Blob> {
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
  const [bulk, setBulk] = useState<Bulk[]>([]);
  const [fichas, setFichas] = useState<"" | "busy" | "ok" | "fail">("");
  const [sorting, setSorting] = useState(false);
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
        body: JSON.stringify({ business, rubro, rows: base.slice(0, 60).map((x) => ({ nombre: x.nombre, duracion_min: x.duracion_min })) }),
        signal: AbortSignal.timeout(40_000),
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
    const list = [...(files ?? [])].filter((f) => /^image\//.test(f.type)).slice(0, 20);
    if (!list.length) return;
    setSorting(true);
    setErr("");
    try {
      const urls = await Promise.all(list.map((f) => upload(business, f).catch(() => "")));
      const ok = list.map((f, i) => ({ f, url: urls[i] })).filter((x) => x.url);
      if (ok.length < list.length) setErr(`No se pudieron subir ${list.length - ok.length} fotos. Probá con otras.`);
      const start = bulk.length;
      setBulk((b) => [...b, ...ok.map((x) => ({ url: x.url, to: null, busy: true }))]);
      const fd = new FormData();
      fd.set("business", business);
      fd.set("names", JSON.stringify(rows.map((r) => r.nombre)));
      for (const x of ok) fd.append("photo", await toJpeg(x.f, 0, 448), "foto.jpg");
      const r = await fetch("/api/precios-foto/fotos", { method: "POST", body: fd, signal: AbortSignal.timeout(40_000) }).catch(() => null);
      const j = r ? ((await r.json().catch(() => ({}))) as { to?: (number | null)[] }) : {};
      setBulk((b) => b.map((x, i) => (i < start ? x : { url: x.url, to: j.to?.[i - start] ?? null })));
    } finally {
      setSorting(false);
      if (bulkInp.current) bulkInp.current.value = "";
    }
  }

  /** Fotos finales de cada renglón: las subidas de a una y las del lote asignadas, hasta lo que permite el plan. */
  const photosOf = (i: number) => [...rows[i].fotos, ...bulk.filter((b) => b.to === i).map((b) => b.url)].slice(0, perItem);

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
  const missingDur = svc ? rows.filter((r) => r.nombre.trim() && !r.duracion_min).length : 0;
  const toConfirm = svc ? rows.filter((r) => r.nombre.trim() && (r.dsrc === "plantilla" || !r.duracion_min)).length : 0;
  const close = () => {
    setOpen(false);
    setStep("pick");
    setRows([]);
    setBulk([]);
    setFichas("");
    setErr("");
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className || "btn btn-outline !min-h-11 w-full"}>
        📷 Cargar con una foto
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[200] overflow-y-auto bg-black/85 p-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)]" onClick={(e) => e.target === e.currentTarget && step !== "reading" && step !== "saving" && close()}>
            <div className="card mx-auto max-w-2xl space-y-3 p-4">
              <div className="flex items-center gap-2">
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
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {bulk.map((b, k) => (
                            <div key={k} className="flex items-center gap-2 rounded-xl border border-[var(--hair)] p-1.5">
                              <img src={b.url} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                              <select
                                aria-label="Servicio de esta foto"
                                value={b.to ?? ""}
                                disabled={b.busy}
                                onChange={(e) => setBulk((all) => all.map((x, j) => (j === k ? { ...x, to: e.target.value === "" ? null : Number(e.target.value) } : x)))}
                                className={`min-w-0 flex-1 rounded-lg border bg-[var(--s1)] px-1.5 py-1.5 text-[12px] text-[var(--ink)] ${b.to === null && !b.busy ? "border-amber-400/70" : "border-[var(--line)]"}`}
                              >
                                <option value="">{b.busy ? "Mirando la foto…" : "Sin asignar"}</option>
                                {rows.map((r, i) => (
                                  <option key={i} value={i}>
                                    {r.nombre || `${svc ? "Servicio" : "Producto"} ${i + 1}`}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ))}
                        </div>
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
                  <div className="space-y-2.5">
                    {rows.map((r, i) => {
                      const pct = r.precio && r.precio_anterior && r.precio_anterior > r.precio ? Math.round(((r.precio_anterior - r.precio) / r.precio_anterior) * 100) : 0;
                      const nFotos = photos ? photosOf(i).length : 0;
                      return (
                        <div key={i} className="space-y-2 rounded-2xl border border-[var(--hair)] p-3">
                          <div className="flex items-end gap-2">
                            <label className="block min-w-0 flex-1">
                              <span className={lbl}>
                                {svc ? "Servicio" : "Producto"} {i + 1}
                              </span>
                              <input value={r.nombre} onChange={(e) => edit(i, { nombre: e.target.value })} placeholder="Nombre" maxLength={120} className={cell} />
                            </label>
                            <button type="button" aria-label="Borrar" onClick={() => remove(i)} className="h-[38px] shrink-0 rounded-lg border border-red-400/40 px-3 text-red-300">
                              ✕
                            </button>
                          </div>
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
                          <details className="text-[12.5px]">
                            <summary className="cursor-pointer text-[var(--soft)]">
                              ▸ Ficha{photos ? ", fotos" : ""} y categoría{" "}
                              {r.fsrc === "plantilla" || r.fsrc === "ia" ? <span className="text-[var(--pk)]">· ficha sugerida ✓</span> : null}
                              {nFotos > 0 && <span className="text-emerald-300"> · 📷 {nFotos}</span>}
                            </summary>
                            <div className="mt-2 space-y-2">
                              {(r.fsrc === "plantilla" || r.fsrc === "ia") && (
                                <p className="rounded-lg border border-[var(--gold-line)] px-2.5 py-1.5 text-[12px] text-[var(--soft)]">
                                  {r.fsrc === "plantilla" ? "Sugerida desde la plantilla de un servicio parecido. Revisá que coincida con lo que hacés, sobre todo los cuidados." : "Sugerida por la IA. Revisala y completá qué incluye si querés."}
                                </p>
                              )}
                              <label className="block">
                                <span className={lbl}>Frase corta</span>
                                <input value={r.corta} onChange={(e) => edit(i, { corta: e.target.value, fsrc: r.fsrc && r.fsrc !== "vos" ? r.fsrc : "vos" })} maxLength={120} placeholder="Ej: Uñas prolijas y duraderas" className={cell} />
                              </label>
                              <label className="block">
                                <span className={lbl}>Descripción</span>
                                <textarea value={r.descripcion} onChange={(e) => edit(i, { descripcion: e.target.value })} maxLength={2000} rows={3} placeholder="En qué consiste el servicio" className={cell} />
                              </label>
                              {photos && <RowFotos bizId={business} fotos={r.fotos} max={perItem} onSet={(slot, url) => setFoto(i, slot, url)} />}
                              <label className="block">
                                <span className={lbl}>Categoría</span>
                                <input value={r.categoria} onChange={(e) => edit(i, { categoria: e.target.value })} placeholder="General" maxLength={60} className={cell} />
                              </label>
                            </div>
                          </details>
                        </div>
                      );
                    })}
                  </div>
                  <button type="button" onClick={() => setRows((rs) => [...rs, empty()])} className="chip !h-9 text-[13px]">
                    + Agregar renglón
                  </button>
                  <div className="sticky bottom-0 -mx-4 -mb-4 space-y-1 border-t border-[var(--hair)] bg-black/85 p-3 backdrop-blur">
                    {toConfirm > 0 && <p className="text-center text-[12px] text-amber-200">{toConfirm} {toConfirm === 1 ? "duración para revisar" : "duraciones para revisar"} (en amarillo).</p>}
                    <button type="button" onClick={save} disabled={step === "saving" || sorting || !n} className="btn btn-primary !min-h-12 w-full">
                      {step === "saving" ? "Guardando…" : `Cargar ${n} ${n === 1 ? word.slice(0, -1) : word}`}
                    </button>
                    {left !== null && <p className="muted text-center text-[11.5px]">Te quedan {left} lecturas de fotos hoy.</p>}
                  </div>
                </>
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
              {err && <p className="text-center text-sm text-red-300">{err}</p>}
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
