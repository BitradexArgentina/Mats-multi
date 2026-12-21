"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { suggestOld, upload } from "@/app/[slug]/admin/empezar/rows";

type Row = { nombre: string; precio: number | null; duracion_min: number | null; categoria: string; precio_anterior: number | null; fotos: string[] };
const money = (n: number) => `$${n.toLocaleString("es-AR")}`;

/** Deja la foto entre 1200 y 1600 px de lado y la pasa a JPEG (lo que mejor lee la IA). */
async function toJpeg(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  // Entre 1200 y 1600 px: las fotos chicas se agrandan un poco para que la IA lea mejor.
  const side = Math.max(bmp.width, bmp.height);
  const k = Math.min(1600 / side, Math.max(1, 1200 / side));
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

/**
 * «📷 Cargar con una foto»: el dueño sube 1 a 3 fotos de su lista de precios, la IA la lee y aparece una tabla
 * para revisar y corregir. No se guarda nada hasta tocar «Cargar X servicios».
 */
export function PricePhoto({ business, kind = "service", className = "", photos = true }: { business: string; kind?: "service" | "product"; className?: string; photos?: boolean }) {
  const router = useRouter();
  const inp = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"pick" | "reading" | "table" | "saving" | "done">("pick");
  const [rows, setRows] = useState<Row[]>([]);
  const [err, setErr] = useState("");
  const [left, setLeft] = useState<number | null>(null);
  const [done, setDone] = useState<[number, number]>([0, 0]);
  const word = kind === "product" ? "productos" : "servicios";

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
      const j = (await r.json().catch(() => ({}))) as { rows?: Row[]; left?: number; error?: string };
      if (!r.ok || !j.rows) throw new Error(j.error || "No se pudo leer la foto.");
      if (typeof j.left === "number") setLeft(j.left);
      if (!j.rows.length) throw new Error("No encontramos servicios en la foto. Probá con una más nítida y derecha.");
      // Precio tachado sugerido (hasta 30% más, igual que en el asistente): se puede cambiar o borrar.
      setRows(j.rows.map((r) => ({ ...r, precio_anterior: r.precio ? suggestOld(r.precio) : null, fotos: [] })));
      setStep("table");
    } catch (e) {
      setErr((e as Error).message);
      setStep("pick");
    } finally {
      if (inp.current) inp.current.value = "";
    }
  }

  async function save() {
    const ok = rows.filter((r) => r.nombre.trim());
    if (!ok.length) return setErr("Dejá al menos un renglón con nombre.");
    setErr("");
    setStep("saving");
    const r = await fetch("/api/precios-foto", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ business, kind, rows: ok.map((x) => ({ ...x, nombre: x.nombre.trim(), categoria: x.categoria.trim() })) }),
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

  const set = (i: number, k: Exclude<keyof Row, "fotos">, v: string) =>
    setRows((rs) => rs.map((r, j) => (j !== i ? r : { ...r, [k]: k === "nombre" || k === "categoria" ? v : numOrNull(v) })));
  const setFoto = (i: number, slot: number, url: string) =>
    setRows((rs) => rs.map((r, j) => (j !== i ? r : { ...r, fotos: (slot < r.fotos.length ? r.fotos.map((u, k) => (k === slot ? url : u)) : [...r.fotos, url]).filter(Boolean) })));
  const cell = "w-full rounded-lg border border-[var(--line)] bg-[var(--s1)] px-2.5 py-2 text-[14px] text-[var(--ink)]";
  const lbl = "mb-0.5 block truncate text-[11px] text-[var(--soft)]";
  const n = rows.filter((r) => r.nombre.trim()).length;
  const close = () => {
    setOpen(false);
    setStep("pick");
    setRows([]);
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

              {step === "reading" && <p className="py-10 text-center text-sm">Leyendo tu lista de precios… puede tardar unos segundos.</p>}

              {(step === "table" || step === "saving") && (
                <>
                  <p className="muted text-[13px]">
                    Revisá el nombre y el precio de cada uno. Corregí lo que haga falta y borrá lo que no va. Te sugerimos un precio tachado (hasta 30% más) para que tu cliente vea que ahorra: cambialo o borralo si no lo querés. Las fotos las podés subir ahora o después.
                    {kind === "service" && " Si un servicio queda sin duración, se carga con 60 min y la podés cambiar después."}
                  </p>
                  <div className="space-y-2.5">
                    {rows.map((r, i) => {
                      const pct = r.precio && r.precio_anterior && r.precio_anterior > r.precio ? Math.round(((r.precio_anterior - r.precio) / r.precio_anterior) * 100) : 0;
                      return (
                        <div key={i} className="space-y-2 rounded-2xl border border-[var(--hair)] p-3">
                          <div className="flex items-end gap-2">
                            <label className="block min-w-0 flex-1">
                              <span className={lbl}>{kind === "product" ? "Producto" : "Servicio"} {i + 1}</span>
                              <input value={r.nombre} onChange={(e) => set(i, "nombre", e.target.value)} placeholder="Nombre" maxLength={120} className={cell} />
                            </label>
                            <button type="button" aria-label="Borrar" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} className="h-[38px] shrink-0 rounded-lg border border-red-400/40 px-3 text-red-300">
                              ✕
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <label className="block min-w-0">
                              <span className={lbl}>Precio</span>
                              <input inputMode="numeric" value={r.precio ?? ""} onChange={(e) => set(i, "precio", e.target.value)} placeholder="$" className={cell} />
                            </label>
                            <label className="block min-w-0">
                              <span className={lbl}>Precio tachado (sugerido)</span>
                              <input inputMode="numeric" value={r.precio_anterior ?? ""} onChange={(e) => set(i, "precio_anterior", e.target.value)} placeholder="opcional" className={cell} />
                            </label>
                          </div>
                          {pct > 0 && (
                            <p className="text-[12px] text-emerald-300">
                              Tu cliente ve <s className="text-[var(--soft)]">{money(r.precio_anterior!)}</s> <b>{money(r.precio!)}</b> · ahorra {pct}%
                            </p>
                          )}
                          <details className="text-[12.5px]">
                            <summary className="cursor-pointer text-[var(--soft)]">{photos ? "Fotos, " : ""}{kind === "service" ? "duración y " : ""}categoría (opcional)</summary>
                            <div className="mt-2 space-y-2">
                              {photos && <RowFotos bizId={business} fotos={r.fotos} onSet={(slot, url) => setFoto(i, slot, url)} />}
                              <div className={`grid gap-2 ${kind === "service" ? "grid-cols-2" : ""}`}>
                                {kind === "service" && (
                                  <label className="block min-w-0">
                                    <span className={lbl}>Duración en minutos</span>
                                    <input inputMode="numeric" value={r.duracion_min ?? ""} onChange={(e) => set(i, "duracion_min", e.target.value)} placeholder="60" className={cell} />
                                  </label>
                                )}
                                <label className="block min-w-0">
                                  <span className={lbl}>Categoría</span>
                                  <input value={r.categoria} onChange={(e) => set(i, "categoria", e.target.value)} placeholder="General" maxLength={60} className={cell} />
                                </label>
                              </div>
                            </div>
                          </details>
                        </div>
                      );
                    })}
                  </div>
                  <button type="button" onClick={() => setRows((rs) => [...rs, { nombre: "", precio: null, duracion_min: null, categoria: "", precio_anterior: null, fotos: [] }])} className="chip !h-9 text-[13px]">
                    + Agregar renglón
                  </button>
                  <div className="sticky bottom-0 -mx-4 -mb-4 space-y-1 border-t border-[var(--hair)] bg-black/85 p-3 backdrop-blur">
                    <button type="button" onClick={save} disabled={step === "saving" || !n} className="btn btn-primary !min-h-12 w-full">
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

/** Hasta 2 fotos por servicio, opcionales (se achican a WebP y van a la carpeta de la tienda). */
function RowFotos({ bizId, fotos, onSet }: { bizId: string; fotos: string[]; onSet: (slot: number, url: string) => void }) {
  const [busy, setBusy] = useState(-1);
  const [err, setErr] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const slot = useRef(0);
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
      {[0, 1].map((i) => (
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
