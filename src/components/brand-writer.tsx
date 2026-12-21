"use client";

import { useState, useTransition } from "react";
import { saveBrandTexts } from "@/app/[slug]/admin/marca/brand-ai-actions";
import { BRAND_FIELDS, type BrandAnswers, type BrandWriting } from "@/lib/brand-ai";

const chip = (on: boolean) => `chip !h-9 text-[13px] ${on ? "!border-[var(--pk)] !bg-[color-mix(in_srgb,var(--pk)_14%,transparent)] !text-[var(--ink)]" : ""}`;
const cell = "w-full rounded-xl border border-[var(--hair)] bg-black/30 px-3 py-2 text-[14px]";
const fit = (s: string) => Math.min(8, Math.max(1, Math.ceil(s.length / 36)));

/**
 * «⚡ Textos de tu marca con IA»: 2 preguntas (qué te hace distinto, tono con «Otra») y la IA escribe la frase de portada,
 * la bienvenida, los textos de la tarjeta del turno y «Sobre nosotros». El dueño revisa, corrige y tilda qué guardar.
 */
export function BrandWriter({ slug, business, name, rubro, current, reload }: { slug: string; business: string; name: string; rubro: string; current: Partial<BrandWriting>; reload?: boolean }) {
  const [open, setOpen] = useState(false);
  const [diff, setDiff] = useState("");
  const [tone, setTone] = useState<BrandAnswers["tone"]>("cercano");
  const [toneText, setToneText] = useState("");
  const [w, setW] = useState<BrandWriting | null>(null);
  const [use, setUse] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [pending, run] = useTransition();

  async function write() {
    setErr("");
    setBusy(true);
    try {
      const r = await fetch("/api/marca-ia", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ business, name, rubro, diff, tone, toneText }), signal: AbortSignal.timeout(40_000) });
      const j = (await r.json().catch(() => ({}))) as BrandWriting & { error?: string };
      if (!r.ok) throw new Error(j.error ?? "No se pudo escribir.");
      setW(j);
      // Lo que el dueño ya escribió no se pisa salvo que lo tilde.
      setUse(Object.fromEntries(BRAND_FIELDS.map((f) => [f.key, !!j[f.key] && !(current[f.key] ?? "").trim()])));
    } catch (e) {
      setErr(e instanceof Error && e.name !== "TimeoutError" ? e.message : "Tardó demasiado. Probá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  function save() {
    if (!w) return;
    setErr("");
    run(async () => {
      const pick = Object.fromEntries(BRAND_FIELDS.filter((f) => use[f.key]).map((f) => [f.key, w[f.key]]));
      if (!Object.keys(pick).length) return setErr("Tildá al menos un texto para guardar.");
      const r = await saveBrandTexts(slug, pick);
      if (!r.ok) return setErr(r.error ?? "Error");
      // En Marca los casilleros tienen los textos viejos: se recarga para que Guardar no los pise.
      if (reload) return window.location.reload();
      setDone(true);
    });
  }

  if (done)
    return (
      <div className="card space-y-1 border-emerald-400/40 p-3.5">
        <b className="block">✓ Textos guardados</b>
        <p className="muted text-[13px]">Ya se ven en tu tienda. Podés cambiarlos cuando quieras en Marca → Textos.</p>
        <a href={`/${slug}`} target="_blank" rel="noopener" className="chip !h-9 w-full justify-center text-[13px]">
          👀 Ver mi tienda
        </a>
      </div>
    );

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="card flex w-full items-center gap-3 border-[var(--gold-line)] p-3.5 text-left">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl [background:var(--metal)] text-[20px]">⚡</span>
        <span className="min-w-0 flex-1">
          <b className="block text-[15px]">Textos de tu marca con IA</b>
          <span className="block text-[12.5px] leading-snug text-[var(--soft)]">Contestá 2 preguntas y te escribimos la frase de portada, la bienvenida, la tarjeta del turno y «Sobre nosotros».</span>
        </span>
        <span className="text-[var(--pk)]">›</span>
      </button>
    );

  return (
    <div className="card space-y-3 border-[var(--gold-line)] p-3.5">
      <b className="block text-[15px]">⚡ Textos de tu marca</b>
      <label className="block space-y-1">
        <span className="text-[13px] font-semibold">¿Qué hace distinto a tu negocio? Escribilo con tus palabras</span>
        <textarea value={diff} onChange={(e) => setDiff(e.target.value)} maxLength={400} rows={3} placeholder="Ej: atiendo yo misma, uso productos veganos y cada turno dura lo que necesita, sin apuro." className={cell} />
        <span className="muted block text-[12px]">Usamos solo lo que pongas acá: nunca inventamos años, premios ni números.</span>
      </label>
      <div className="space-y-1.5">
        <span className="text-[13px] font-semibold">¿Cómo querés sonar?</span>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["cercano", "Cercano"],
              ["elegante", "Elegante"],
              ["divertido", "Alegre"],
              ["otro", "✏️ Otra"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" onClick={() => setTone(k)} className={chip(tone === k)}>
              {l}
            </button>
          ))}
        </div>
        {tone === "otro" && <textarea autoFocus value={toneText} onChange={(e) => setToneText(e.target.value)} maxLength={160} rows={2} placeholder="Ej: canchero y directo, como hablamos en la barbería" className={cell} />}
      </div>
      <button type="button" onClick={write} disabled={busy} className="btn btn-primary !min-h-12 w-full">
        {busy ? "Escribiendo…" : w ? "↻ Escribir de nuevo" : "✨ Escribir mis textos"}
      </button>
      {w && (
        <div className="space-y-2.5">
          <p className="muted text-[12.5px]">Revisá y corregí. Se guarda solo lo tildado (lo que ya tenías escrito queda destildado).</p>
          {BRAND_FIELDS.map((f) => (
            <div key={f.key} className="space-y-1 rounded-xl border border-[var(--hair)] p-2">
              <label className="flex items-center gap-2 text-[13px] font-semibold">
                <input type="checkbox" checked={!!use[f.key]} onChange={(e) => setUse((u) => ({ ...u, [f.key]: e.target.checked }))} className="h-4 w-4 accent-[var(--pk)]" />
                <span className="flex-1">{f.label}</span>
                <span className="muted text-[11px] font-normal">
                  {w[f.key].length}/{f.max}
                </span>
              </label>
              <textarea value={w[f.key]} onChange={(e) => { setW({ ...w, [f.key]: e.target.value.slice(0, f.max) }); setUse((u) => ({ ...u, [f.key]: true })); }} rows={fit(w[f.key])} className={cell} />
              {(current[f.key] ?? "").trim() && <span className="muted block text-[11.5px]">Ahora tenés: «{current[f.key]}»</span>}
            </div>
          ))}
          <button type="button" onClick={save} disabled={pending} className="btn btn-primary !min-h-12 w-full">
            {pending ? "Guardando…" : "Guardar textos"}
          </button>
        </div>
      )}
      {err && <p className="text-center text-sm text-red-300">{err}</p>}
    </div>
  );
}
