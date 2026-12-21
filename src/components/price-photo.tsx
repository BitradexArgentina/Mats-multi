"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";

type Row = { nombre: string; precio: number | null; duracion_min: number | null; categoria: string };

/** Achica a 1600 px de lado y la pasa a JPEG (lo que mejor lee la IA). */
async function toJpeg(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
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
export function PricePhoto({ business, kind = "service", className = "" }: { business: string; kind?: "service" | "product"; className?: string }) {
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
      const r = await fetch("/api/precios-foto", { method: "POST", body: fd });
      const j = (await r.json().catch(() => ({}))) as { rows?: Row[]; left?: number; error?: string };
      if (!r.ok || !j.rows) throw new Error(j.error || "No se pudo leer la foto.");
      if (typeof j.left === "number") setLeft(j.left);
      if (!j.rows.length) throw new Error("No encontramos servicios en la foto. Probá con una más nítida y derecha.");
      setRows(j.rows);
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

  const set = (i: number, k: keyof Row, v: string) =>
    setRows((rs) => rs.map((r, j) => (j !== i ? r : { ...r, [k]: k === "precio" || k === "duracion_min" ? numOrNull(v) : v })));
  const cell = "w-full rounded-lg border border-[var(--line)] bg-[var(--s1)] px-2 py-1.5 text-[13px] text-[var(--ink)]";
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
                    Revisá lo que leímos. Corregí lo que haga falta y borrá lo que no va. Lo que no se veía en la foto quedó vacío.
                    {kind === "service" && " Si un servicio queda sin duración, se carga con 60 min y la podés cambiar después."}
                  </p>
                  <div className="space-y-2">
                    {rows.map((r, i) => (
                      <div key={i} className="grid grid-cols-[1fr_auto] gap-1.5 rounded-xl border border-[var(--hair)] p-2 sm:grid-cols-[2fr_1fr_0.8fr_1.2fr_auto]">
                        <input aria-label="Nombre" value={r.nombre} onChange={(e) => set(i, "nombre", e.target.value)} placeholder="Nombre" maxLength={120} className={`${cell} col-span-1`} />
                        <button type="button" aria-label="Borrar renglón" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} className="row-span-1 rounded-lg border border-red-400/40 px-2.5 text-red-300 sm:order-last">
                          ✕
                        </button>
                        <div className="col-span-2 grid grid-cols-3 gap-1.5 sm:col-span-1 sm:contents">
                          <input aria-label="Precio" inputMode="numeric" value={r.precio ?? ""} onChange={(e) => set(i, "precio", e.target.value)} placeholder="Precio" className={cell} />
                          {kind === "service" && <input aria-label="Duración en minutos" inputMode="numeric" value={r.duracion_min ?? ""} onChange={(e) => set(i, "duracion_min", e.target.value)} placeholder="Min" className={cell} />}
                          <input aria-label="Categoría" value={r.categoria} onChange={(e) => set(i, "categoria", e.target.value)} placeholder="Categoría" maxLength={60} className={cell} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <button type="button" onClick={() => setRows((rs) => [...rs, { nombre: "", precio: null, duracion_min: null, categoria: "" }])} className="chip !h-9 text-[13px]">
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
