"use client";

import { useRef, useState, useTransition } from "react";
import { createCourse } from "@/app/[slug]/admin/academia-programa/actions";
import type { CourseDraft } from "@/lib/course-ai";
import { toJpeg } from "@/components/price-photo";
import { accessLabel, accessOf } from "@/lib/academia-setup";

type Mod = { t: string; sum: string; lessons: { t: string; v: string }[] };
type Draft = Omit<CourseDraft, "mods"> & { mods: Mod[]; acc: string };

const fit = (t: string, w = 36) => Math.min(14, Math.max(2, t.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / w)), 0)));

/** «Armá un curso desde el programa»: fotos o texto del programa → curso completo para revisar → se crea oculto en la academia. */
export function CourseFromProgram({ slug, business }: { slug: string; business: string }) {
  const [step, setStep] = useState<"pick" | "reading" | "review" | "done">("pick");
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [d, setD] = useState<Draft | null>(null);
  const [links, setLinks] = useState("");
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [pending, run] = useTransition();
  const inp = useRef<HTMLInputElement>(null);
  const set = (p: Partial<Draft>) => setD((x) => (x ? { ...x, ...p } : x));
  const setMod = (i: number, p: Partial<Mod>) => setD((x) => (x ? { ...x, mods: x.mods.map((m, k) => (k === i ? { ...m, ...p } : m)) } : x));

  async function read() {
    setErr("");
    setStep("reading");
    try {
      const fd = new FormData();
      fd.set("business", business);
      fd.set("text", text);
      for (const f of files) fd.append("photo", (await toJpeg(f).catch(() => null)) ?? f, "programa.jpg");
      const r = await fetch("/api/academia-programa", { method: "POST", body: fd, signal: AbortSignal.timeout(90_000) });
      const j = (await r.json().catch(() => ({}))) as { course?: CourseDraft; left?: number; error?: string };
      if (!r.ok || !j.course) throw new Error(j.error ?? "No se pudo leer el programa.");
      setD({ ...j.course, acc: j.course.dur, mods: j.course.mods.map((m) => ({ ...m, lessons: m.lessons.map((t) => ({ t, v: "" })) })) });
      setInfo(typeof j.left === "number" ? `Te quedan ${j.left} lecturas hoy.` : "");
      setStep("review");
    } catch (e) {
      setErr(e instanceof Error && e.name !== "TimeoutError" ? e.message : "Tardó demasiado. Probá de nuevo o con menos fotos.");
      setStep("pick");
    }
  }

  /** Pega una lista de links (uno por renglón) en las clases, en orden. */
  function applyLinks() {
    const ls = links.split("\n").map((l) => l.match(/https?:\/\/\S+/)?.[0] ?? "").filter(Boolean);
    let k = 0;
    setD((x) => (x ? { ...x, mods: x.mods.map((m) => ({ ...m, lessons: m.lessons.map((l) => ({ ...l, v: ls[k] !== undefined ? ls[k++] : l.v })) })) } : x));
    setLinks("");
  }

  function save() {
    if (!d) return;
    setErr("");
    run(async () => {
      const r = await createCourse(slug, {
        ...d,
        learn: d.learn.filter((x) => x.trim()),
        who: d.who.filter((x) => x.trim()),
        mods: d.mods.filter((m) => m.t.trim()).map((m) => ({ ...m, lessons: m.lessons.filter((l) => l.t.trim()) })),
        faqs: d.faqs.filter((f) => f.q.trim() && f.a.trim()),
      });
      if (!r.ok) return setErr(r.error ?? "Error");
      setInfo(r.lessons ? `Se sumaron ${r.lessons} clases con video al campus.` : "Las clases quedaron en el temario: sumales el video cuando quieras.");
      setStep("done");
    });
  }

  const cell = "w-full rounded-xl border border-[var(--hair)] bg-black/30 px-3 py-2 text-[14px] leading-snug";
  const lbl = "mb-1 block text-[12px] text-[var(--soft)]";
  const nLessons = d?.mods.reduce((n, m) => n + m.lessons.length, 0) ?? 0;
  const nLinks = d?.mods.reduce((n, m) => n + m.lessons.filter((l) => /^https?:\/\//.test(l.v)).length, 0) ?? 0;

  if (step === "done")
    return (
      <div className="card space-y-2 border-emerald-400/40 p-4">
        <b className="block text-[16px]">✓ Curso creado (oculto)</b>
        <p className="muted text-[13px]">{info} Entrá al panel de la academia para ponerle foto, revisar el precio y publicarlo cuando quieras.</p>
        <a href={`/${slug}/academia#/panel`} className="btn btn-primary !min-h-12 w-full">
          Ir al panel de la academia
        </a>
        <button type="button" onClick={() => { setD(null); setFiles([]); setText(""); setStep("pick"); }} className="chip !h-10 w-full justify-center text-[13px]">
          Armar otro curso
        </button>
      </div>
    );

  if (step === "pick" || step === "reading")
    return (
      <div className="card space-y-3 border-[var(--gold-line)] p-4">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl [background:var(--metal)] text-[20px]">🎓</span>
          <div className="min-w-0 space-y-0.5">
            <b className="block text-[15px]">Armá un curso completo desde su programa</b>
            <p className="text-[12.5px] leading-snug text-[var(--soft)]">Subí fotos del programa o temario (hasta 4) o pegá el texto. Armamos el curso con descripción, qué van a aprender, para quién es, el temario por módulos con sus clases y las preguntas frecuentes. Lo revisás y se crea oculto, listo para publicar.</p>
          </div>
        </div>
        <input ref={inp} type="file" accept="image/*" multiple className="hidden" onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, 4))} />
        <button type="button" onClick={() => inp.current?.click()} disabled={step === "reading"} className="btn btn-outline !min-h-12 w-full">
          📷 {files.length ? `${files.length} ${files.length === 1 ? "foto elegida" : "fotos elegidas"} · cambiar` : "Elegir fotos del programa"}
        </button>
        <label className="block">
          <span className={lbl}>O pegá el texto del programa</span>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={12000} placeholder="Ej: Módulo 1: Introducción. Clase 1: …" className={cell} disabled={step === "reading"} />
        </label>
        {err && <p className="text-sm text-red-300">{err}</p>}
        <button type="button" onClick={read} disabled={step === "reading" || (!files.length && text.trim().length < 40)} className="btn btn-primary !min-h-12 w-full">
          {step === "reading" ? "Leyendo el programa… (puede tardar unos segundos)" : "Armar el curso"}
        </button>
      </div>
    );

  if (!d) return null;
  return (
    <div className="space-y-3">
      <div className="card space-y-2.5 border-[var(--gold-line)] p-4">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setStep("pick")} className="chip !h-9 !px-3 text-[13px]">
            ← Volver
          </button>
          <b className="text-[15px]">🎓 Revisá el curso</b>
        </div>
        <p className="muted text-[12.5px]">Todo se puede corregir. Lo que el programa no decía quedó vacío. {info}</p>
        <label className="block">
          <span className={lbl}>Nombre del curso</span>
          <input value={d.t} onChange={(e) => set({ t: e.target.value })} maxLength={120} className={`${cell} font-semibold`} />
        </label>
        <label className="block">
          <span className={lbl}>Frase corta (se ve en la tarjeta del curso)</span>
          <input value={d.sub} onChange={(e) => set({ sub: e.target.value })} maxLength={120} className={cell} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className={lbl}>Modalidad</span>
            <select value={d.tipo} onChange={(e) => set({ tipo: e.target.value as Draft["tipo"] })} className={cell}>
              <option value="online">Online</option>
              <option value="presencial">Presencial</option>
            </select>
          </label>
          <label className="block">
            <span className={`${lbl} ${d.price ? "" : "!text-amber-300"}`}>{d.price ? "Precio" : "Precio (falta)"}</span>
            <input inputMode="numeric" value={d.price || ""} onChange={(e) => set({ price: Number(e.target.value.replace(/\D/g, "")) || 0 })} placeholder="$" className={cell} />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className={lbl}>Duración</span>
            <input value={d.dur} onChange={(e) => set({ dur: e.target.value })} maxLength={60} placeholder="Ej: 8 semanas" className={cell} />
          </label>
          <label className="block">
            <span className={lbl}>Días, horarios o lugar</span>
            <input value={d.dates} onChange={(e) => set({ dates: e.target.value })} maxLength={300} placeholder="opcional" className={cell} />
          </label>
        </div>
        <label className="block">
          <span className={lbl}>¿Por cuánto tiempo puede ver las clases?</span>
          <input value={d.acc} onChange={(e) => set({ acc: e.target.value })} maxLength={80} placeholder="Ej: 30 días, 3 clases, 6 meses o sin vencimiento" className={cell} />
          <span className="muted mt-1 block text-[12px]">Escribilo con tus palabras. Se guarda como: <b>{accessLabel(accessOf(d.acc), "la de tu academia")}</b></span>
        </label>
        <label className="block">
          <span className={lbl}>Descripción</span>
          <textarea value={d.desc} onChange={(e) => set({ desc: e.target.value })} maxLength={1200} rows={fit(d.desc)} className={cell} />
        </label>
        <label className="block">
          <span className={lbl}>Qué van a aprender (uno por renglón)</span>
          <textarea value={d.learn.join("\n")} onChange={(e) => set({ learn: e.target.value.split("\n") })} rows={fit(d.learn.join("\n"))} className={cell} />
        </label>
        <label className="block">
          <span className={lbl}>Para quién es (uno por renglón)</span>
          <textarea value={d.who.join("\n")} onChange={(e) => set({ who: e.target.value.split("\n") })} rows={fit(d.who.join("\n"))} className={cell} />
        </label>
      </div>

      <div className="card space-y-2.5 border-[var(--gold-line)] p-4">
        <b className="block text-[15px]">
          📚 Temario · {d.mods.length} módulos · {nLessons} clases
        </b>
        <p className="muted text-[12.5px]">Las clases con link de video (YouTube, Vimeo, Drive…) se suman al campus. Las que no tienen link quedan en el temario y les sumás el video después.</p>
        <details className="rounded-xl border border-[var(--gold-line)] bg-[color-mix(in_srgb,var(--pk)_6%,transparent)] px-3 py-2">
          <summary className="cursor-pointer text-[13px] font-semibold">🎬 ¿Cómo subo mis videos sin que los vea cualquiera?</summary>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[12.5px] leading-snug">
            <li>
              Abrí la app de <b>YouTube</b> en tu celular (con tu cuenta de Google) y tocá el botón <b>+</b> de abajo.
            </li>
            <li>
              Tocá <b>Subir un video</b> y elegí el video de la clase.
            </li>
            <li>Poné como título el nombre de la clase (así no te mareás después).</li>
            <li>
              En <b>Visibilidad</b> elegí <b>Oculto</b> (en algunos celulares dice «No listado»). Así solo lo ve quien tiene el link: tus estudiantes desde el campus. <b>No elijas «Privado»</b>, porque ellos no lo podrían ver.
            </li>
            <li>
              Tocá <b>Subir</b>. Cuando termine, abrí el video, tocá <b>Compartir</b> → <b>Copiar vínculo</b>.
            </li>
            <li>Pegá los links acá abajo, uno por renglón, en el orden de las clases.</li>
          </ol>
          <p className="muted mt-2 text-[12px]">Consejo: subí todos los videos primero y después copiá los links en orden. Si un video todavía no lo tenés, dejá esa clase sin link y lo sumás más adelante.</p>
        </details>
        <details className="rounded-xl border border-[var(--hair)] px-3 py-2" open={nLinks === 0}>
          <summary className="cursor-pointer text-[13px]">🔗 Pegar todos los links de una vez ({nLinks} de {nLessons} con link)</summary>
          <textarea value={links} onChange={(e) => setLinks(e.target.value)} rows={4} placeholder={"Un link por renglón, en el orden de las clases"} className={`${cell} mt-2`} />
          <button type="button" onClick={applyLinks} disabled={!links.trim()} className="chip mt-2 !h-9 text-[13px]">
            Poner los links en orden
          </button>
        </details>
        {d.mods.map((m, i) => (
          <div key={i} className="space-y-2 rounded-2xl border border-[var(--hair)] p-3">
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full [background:var(--metal)] text-[13px] font-bold text-[#17130b]">{i + 1}</span>
              <input value={m.t} onChange={(e) => setMod(i, { t: e.target.value })} maxLength={80} className={`${cell} font-semibold`} />
              <button type="button" aria-label="Borrar módulo" onClick={() => set({ mods: d.mods.filter((_, k) => k !== i) })} className="shrink-0 rounded-full border border-red-400/45 px-2.5 py-1 text-[12px] text-red-300">
                🗑
              </button>
            </div>
            <input value={m.sum} onChange={(e) => setMod(i, { sum: e.target.value })} maxLength={300} placeholder="Resumen del módulo" className={cell} />
            {m.lessons.map((l, k) => (
              <div key={k} className="space-y-1 rounded-xl bg-black/20 p-2">
                <div className="flex items-center gap-2">
                  <span className="w-5 shrink-0 text-center text-[12px] text-[var(--soft)]">{k + 1}</span>
                  <input value={l.t} onChange={(e) => setMod(i, { lessons: m.lessons.map((x, j) => (j === k ? { ...x, t: e.target.value } : x)) })} maxLength={140} className={cell} />
                  <button type="button" aria-label="Borrar clase" onClick={() => setMod(i, { lessons: m.lessons.filter((_, j) => j !== k) })} className="shrink-0 text-[13px] text-red-300">
                    ✕
                  </button>
                </div>
                <input value={l.v} onChange={(e) => setMod(i, { lessons: m.lessons.map((x, j) => (j === k ? { ...x, v: e.target.value } : x)) })} placeholder="Link del video (opcional)" className={`${cell} !py-1.5 text-[12.5px]`} />
              </div>
            ))}
            <button type="button" onClick={() => setMod(i, { lessons: [...m.lessons, { t: `Clase ${m.lessons.length + 1}`, v: "" }] })} className="chip !h-8 text-[12px]">
              + Clase
            </button>
          </div>
        ))}
        <button type="button" onClick={() => set({ mods: [...d.mods, { t: `Módulo ${d.mods.length + 1}`, sum: "", lessons: [] }] })} className="chip !h-9 text-[13px]">
          + Módulo
        </button>
      </div>

      <div className="card space-y-2.5 border-[var(--gold-line)] p-4">
        <b className="block text-[15px]">❓ Preguntas frecuentes</b>
        {d.faqs.map((f, i) => (
          <div key={i} className="space-y-1 rounded-xl border border-[var(--hair)] p-2">
            <div className="flex items-center gap-2">
              <input value={f.q} onChange={(e) => set({ faqs: d.faqs.map((x, k) => (k === i ? { ...x, q: e.target.value } : x)) })} maxLength={140} className={`${cell} font-semibold`} />
              <button type="button" aria-label="Borrar pregunta" onClick={() => set({ faqs: d.faqs.filter((_, k) => k !== i) })} className="shrink-0 text-[13px] text-red-300">
                ✕
              </button>
            </div>
            <textarea value={f.a} onChange={(e) => set({ faqs: d.faqs.map((x, k) => (k === i ? { ...x, a: e.target.value } : x)) })} maxLength={400} rows={fit(f.a)} className={cell} />
          </div>
        ))}
        {d.faqs.length < 6 && (
          <button type="button" onClick={() => set({ faqs: [...d.faqs, { q: "", a: "" }] })} className="chip !h-9 text-[13px]">
            + Pregunta
          </button>
        )}
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 space-y-1.5 border-t border-[var(--gold-line)] bg-[#0d0b08]/95 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-3 backdrop-blur">
        {err && <p className="text-center text-sm text-red-300">{err}</p>}
        <button type="button" onClick={save} disabled={pending || !d.t.trim()} className="btn btn-primary !min-h-12 w-full">
          {pending ? "Creando…" : `Crear curso · ${d.mods.length} módulos · ${nLessons} clases`}
        </button>
        <p className="muted text-center text-[11.5px]">Se crea oculto: lo publicás desde el panel de la academia.</p>
      </div>
    </div>
  );
}
