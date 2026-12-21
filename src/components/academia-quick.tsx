"use client";

import { useRef, useState, useTransition } from "react";
import { saveAcademia } from "@/app/[slug]/admin/academia-rapida/actions";
import { ACA_DEFAULTS, buildSite, monthsOf, type AcaAnswers, type AcaCustom, type AcaCtx, type AcaSite, type AcaWriting } from "@/lib/academia-setup";
import { createClient } from "@/lib/supabase/client";

const fit = (t: string, w = 36) => Math.min(14, Math.max(2, t.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / w)), 0)));

/** Banner a 1920 × 720 (recorte centrado), como lo pide la web de la academia. */
async function toBanner(f: File): Promise<Blob> {
  const img = await createImageBitmap(f);
  const W = 1920,
    H = 720,
    cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const k = Math.max(W / img.width, H / img.height);
  const w = img.width * k,
    h = img.height * k;
  cv.getContext("2d")!.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  return await new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("canvas"))), "image/jpeg", 0.86));
}

function Step({ n, t, hint, children }: { n: number; t: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="card space-y-3 border-[var(--gold-line)] p-4">
      <div className="flex items-start gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full [background:var(--metal)] text-[14px] font-bold text-[#17130b]">{n}</span>
        <div className="min-w-0">
          <b className="block text-[16px] leading-snug">{t}</b>
          {hint && <small className="muted block text-[12.5px] leading-snug">{hint}</small>}
        </div>
      </div>
      {children}
    </div>
  );
}

/** «Armá tu academia en minutos»: portada, reglas y banner en una pantalla; la IA redacta, el dueño revisa y guarda. */
export function AcademiaQuick({ slug, business, ctx, start, pending: inWizard = false }: { slug: string; business: string; ctx: AcaCtx; start: Partial<AcaAnswers>; pending?: boolean }) {
  const [a, setA] = useState<AcaAnswers>({ ...ACA_DEFAULTS, ...start });
  // Lo que redactó la IA + lo que el dueño corrigió a mano; el resto se rearma solo si cambia una respuesta.
  const [w, setW] = useState<AcaWriting | null>(null);
  const [edits, setEdits] = useState<Partial<AcaSite>>({});
  const [ban, setBan] = useState<{ url: string; busy: boolean } | null>(null);
  const [writing, setWriting] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [pending, run] = useTransition();
  const banInp = useRef<HTMLInputElement>(null);
  const set = (p: Partial<AcaAnswers>) => setA((x) => ({ ...x, ...p }));
  const site: AcaSite | null = w ? { ...buildSite(a, ctx, w), ...edits } : null;
  const ss = (p: Partial<AcaSite>) => setEdits((x) => ({ ...x, ...p }));
  const chip = (on: boolean) => `chip !h-10 justify-center !px-3 text-[13px] ${on ? "!border-[var(--pk)] !bg-[color-mix(in_srgb,var(--pk)_14%,transparent)] text-[var(--ink)]" : "text-[var(--soft)]"}`;
  const cell = "w-full rounded-xl border border-[var(--hair)] bg-black/30 px-3 py-2 text-[14px] leading-snug";
  const lbl = "mb-1 block text-[12px] text-[var(--soft)]";
  const cust = (k: AcaCustom) => a.custom?.[k];
  const setCust = (k: AcaCustom, v: string | undefined) => setA((x) => ({ ...x, custom: { ...x.custom, [k]: v } }));
  /** «✏️ Otra»: respuesta con las palabras del dueño (reemplaza la respuesta armada de esa pregunta). */
  const other = (k: AcaCustom, ph: string, label = "✏️ Otra") => (
    <>
      <button type="button" onClick={() => setCust(k, cust(k) === undefined ? "" : undefined)} className={chip(cust(k) !== undefined)}>
        {label}
      </button>
      {cust(k) !== undefined && <textarea autoFocus value={cust(k)} onChange={(e) => setCust(k, e.target.value)} maxLength={300} rows={2} placeholder={ph} className="mt-1 w-full rounded-xl border border-[var(--pk)] bg-black/30 px-3 py-2 text-[13.5px]" />}
    </>
  );
  const yn = (k: "cert" | "vivo" | "apoyo" | "material", label: string) => (
    <button type="button" onClick={() => set({ [k]: !a[k] } as Partial<AcaAnswers>)} className={chip(a[k])}>
      {a[k] ? "✓ " : ""}
      {label}
    </button>
  );

  async function write() {
    if (a.teach.trim().length < 2) return setErr("Contanos qué enseñás.");
    setErr("");
    setWriting(true);
    try {
      const r = await fetch("/api/academia-rapida", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ business, name: ctx.name, a: { teach: a.teach, teacher: a.teacher, years: a.years, modo: a.modo, level: a.level, cert: a.cert, vivo: a.vivo, apoyo: a.apoyo, material: a.material, extra: cust("extra") ?? "" } }),
        signal: AbortSignal.timeout(45_000),
      });
      const j = (await r.json().catch(() => ({}))) as AcaWriting & { error?: string };
      if (!r.ok) throw new Error(j.error ?? "No se pudo escribir.");
      setW({ q: j.q, about: j.about, areas: j.areas, trust: j.trust });
      setEdits(({ q: _q, about: _a, areas: _r, trust: _t, ...rest }) => rest);
    } catch (e) {
      setErr(e instanceof Error && e.name !== "TimeoutError" ? e.message : "Tardó demasiado. Probá de nuevo.");
    } finally {
      setWriting(false);
    }
  }

  async function onBanner(f?: File) {
    if (!f) return;
    setErr("");
    const local = URL.createObjectURL(f);
    setBan({ url: local, busy: true });
    try {
      const blob = await toBanner(f);
      const path = `${business}/aca/ban-${Date.now().toString(36)}.jpg`;
      const sb = createClient();
      const { error } = await sb.storage.from("media").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
      if (error) throw error;
      setBan({ url: sb.storage.from("media").getPublicUrl(path).data.publicUrl, busy: false });
    } catch {
      setBan(null);
      setErr("No se pudo subir el banner. Probá con otra foto.");
    } finally {
      if (banInp.current) banInp.current.value = "";
    }
  }

  function save() {
    if (!site) return;
    setErr("");
    run(async () => {
      const r = await saveAcademia(slug, { site, meses: (cust("access") && monthsOf(cust("access")!)) || a.meses, senia: a.senia, passPct: a.cert ? a.passPct : 0, ...(ban && !ban.busy ? { ban: ban.url } : {}) });
      if (!r.ok) return setErr(r.error ?? "Error");
      setDone(true);
    });
  }

  if (done)
    return (
      <div className="card space-y-2.5 border-emerald-400/40 p-4">
        <b className="block text-[16px]">✓ Tu academia quedó armada</b>
        <p className="muted text-[13px]">Ya se ve en tu web. Ahora sumá tus cursos: subí el programa de cada uno y lo armamos completo. Si tenías el panel de la academia abierto, recargalo.</p>
        <a href={`/${slug}/admin/academia-programa`} className="btn btn-primary !min-h-12 w-full">
          🎓 Sumar un curso desde su programa
        </a>
        {inWizard && (
          <a href={`/${slug}/admin/empezar?p=7`} className="btn btn-outline !min-h-11 w-full">
            Seguir: cómo te pagan →
          </a>
        )}
        <a href={`/${slug}/academia`} target="_blank" rel="noopener" className="chip !h-10 w-full justify-center text-[13px]">
          Ver mi academia
        </a>
      </div>
    );

  return (
    <div className="space-y-3">
      <Step n={1} t="Tu academia" hint="Con esto escribimos tu portada. Lo que no completes no aparece: nunca inventamos datos.">
        <label className="block">
          <span className={lbl}>¿Qué enseñás?</span>
          <input value={a.teach} onChange={(e) => set({ teach: e.target.value })} maxLength={120} placeholder="Ej: extensiones de pestañas y cejas" className={cell} />
        </label>
        <label className="block">
          <span className={lbl}>¿Quién enseña? (opcional)</span>
          <input value={a.teacher} onChange={(e) => set({ teacher: e.target.value })} maxLength={80} placeholder={`Ej: ${ctx.name} o tu nombre`} className={cell} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className={lbl}>Años de experiencia (opcional)</span>
            <input inputMode="numeric" value={a.years ?? ""} onChange={(e) => set({ years: Number(e.target.value.replace(/\D/g, "")) || null })} placeholder="Ej: 8" className={cell} />
          </label>
          <label className="block">
            <span className={lbl}>Estudiantes formados (opcional)</span>
            <input inputMode="numeric" value={a.students ?? ""} onChange={(e) => set({ students: Number(e.target.value.replace(/\D/g, "")) || null })} placeholder="Ej: 300" className={cell} />
          </label>
        </div>
        <div className="space-y-1.5">
          <span className={lbl}>Modalidad</span>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["online", "Online"],
                ["presencial", "Presencial"],
                ["ambas", "Las dos"],
              ] as const
            ).map(([v, l]) => (
              <button key={v} type="button" onClick={() => set({ modo: v })} className={chip(a.modo === v)}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <span className={lbl}>¿Para quién?</span>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["cero", "Desde cero"],
                ["experiencia", "Con experiencia"],
                ["ambos", "Los dos"],
              ] as const
            ).map(([v, l]) => (
              <button key={v} type="button" onClick={() => { set({ level: v }); setCust("level", undefined); }} className={chip(a.level === v && cust("level") === undefined)}>
                {l}
              </button>
            ))}
            {other("level", "Ej: Para quienes ya trabajan con pestañas y quieren sumar volumen.")}
          </div>
        </div>
        <div className="space-y-1.5">
          <span className={lbl}>Qué incluye (tocá lo que das)</span>
          <div className="flex flex-wrap gap-1.5">
            {yn("cert", "Certificado")}
            {yn("material", "Material descargable")}
            {yn("apoyo", "Acompañamiento por WhatsApp")}
            {yn("vivo", "Clases en vivo")}
            {other("extra", "Ej: Kit de productos incluido, práctica con modelo, mentoría de 3 clases", "✏️ Otra cosa")}
          </div>
        </div>
      </Step>

      <Step n={2} t="Reglas de tu academia" hint="Se aplican a todos tus cursos. Tus datos de cobro no se tocan.">
        {a.modo !== "presencial" && (
          <div className="space-y-1.5">
            <span className={lbl}>¿Por cuánto tiempo pueden ver las clases?</span>
            <span className="muted block text-[12px]">Es la regla general. Si un curso dura distinto (30 días, 3 clases…), lo escribís al cargar ese curso.</span>
            <div className="flex flex-wrap gap-1.5">
              {[1, 3, 6, 12].map((m) => (
                <button key={m} type="button" onClick={() => { set({ meses: m }); setCust("access", undefined); }} className={chip(a.meses === m && cust("access") === undefined)}>
                  {m === 1 ? "1 mes" : `${m} meses`}
                </button>
              ))}
              {other("access", "Ej: 30 días desde la inscripción, o hasta terminar las 3 clases de la mentoría")}
            </div>
          </div>
        )}
        <div className="space-y-1.5">
          <span className={lbl}>¿Cómo se paga?</span>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                [0, "Pago total"],
                [30, "Seña del 30%"],
                [50, "Seña del 50%"],
              ] as const
            ).map(([v, l]) => (
              <button key={v} type="button" onClick={() => { set({ senia: v }); setCust("pay", undefined); }} className={chip(a.senia === v && cust("pay") === undefined)}>
                {l}
              </button>
            ))}
            {other("pay", "Ej: Seña de $20.000 y el resto en 2 cuotas")}
          </div>
        </div>
        {a.cert && (
          <div className="space-y-1.5">
            <span className={lbl}>Nota para aprobar el examen y recibir el certificado</span>
            <div className="flex flex-wrap gap-1.5">
              {[60, 70, 80].map((p) => (
                <button key={p} type="button" onClick={() => { set({ passPct: p }); setCust("cert", undefined); }} className={chip(a.passPct === p && cust("cert") === undefined)}>
                  {p}%
                </button>
              ))}
              {other("cert", "Ej: El certificado se entrega al presentar el trabajo práctico final.")}
            </div>
          </div>
        )}
      </Step>

      <Step n={3} t="Banner de tu academia" hint="Es la foto grande de arriba. Subí una foto horizontal: la ajustamos a 1920 × 720 y ves cómo queda antes de guardar.">
        <input ref={banInp} type="file" accept="image/*" className="hidden" onChange={(e) => onBanner(e.target.files?.[0])} />
        <button type="button" onClick={() => banInp.current?.click()} className="btn btn-outline !min-h-11 w-full">
          🖼 {ban ? "Cambiar banner" : "Subir banner (opcional)"}
        </button>
        {ban && (
          <div className="space-y-2">
            <span className={lbl}>En el celular {ban.busy ? "· subiendo…" : ""}</span>
            <div className="mx-auto w-[220px] overflow-hidden rounded-2xl border border-[var(--hair)] bg-black">
              <img src={ban.url} alt="" className="block aspect-[1920/720] w-full object-cover" />
              <div className="space-y-1 p-2.5">
                <div className="text-[8px] tracking-[.18em] text-[var(--pk)]">{(site?.kick ?? `ACADEMIA ${ctx.name}`).toUpperCase()}</div>
                <div className="text-[13px] font-bold leading-tight">{site?.t1 ?? `Aprendé ${a.teach || "…"}`}</div>
              </div>
            </div>
            <span className={lbl}>En la computadora</span>
            <div className="relative aspect-[1920/720] w-full overflow-hidden rounded-xl border border-[var(--hair)] bg-cover bg-center" style={{ backgroundImage: `linear-gradient(90deg,rgba(10,10,10,.92) 30%,rgba(10,10,10,.2) 70%),url('${ban.url}')` }}>
              <div className="absolute left-[6%] top-1/2 -translate-y-1/2 space-y-1">
                <div className="text-[8px] tracking-[.18em] text-[var(--pk)]">{(site?.kick ?? `ACADEMIA ${ctx.name}`).toUpperCase()}</div>
                <div className="text-[15px] font-bold leading-tight">{site?.t1 ?? `Aprendé ${a.teach || "…"}`}</div>
              </div>
            </div>
            <p className="muted text-[11.5px]">Consejo: dejá lo importante de la foto en el centro y a la derecha. A la izquierda va el título.</p>
          </div>
        )}
      </Step>

      <Step n={4} t="Tu portada" hint="La escribimos con tus respuestas. Revisala y cambiá lo que quieras.">
        {!site ? (
          <button type="button" onClick={write} disabled={writing || a.teach.trim().length < 2} className="btn btn-primary !min-h-12 w-full">
            {writing ? "Escribiendo tu academia…" : "✨ Escribir mi academia"}
          </button>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className={lbl}>Título</span>
                <input value={site.t1} onChange={(e) => ss({ t1: e.target.value })} maxLength={60} className={cell} />
              </label>
              <label className="block">
                <span className={lbl}>Título (color)</span>
                <input value={site.acc} onChange={(e) => ss({ acc: e.target.value })} maxLength={60} className={cell} />
              </label>
            </div>
            <label className="block">
              <span className={lbl}>Frase</span>
              <input value={site.q} onChange={(e) => ss({ q: e.target.value })} maxLength={90} className={cell} />
            </label>
            <label className="block">
              <span className={lbl}>Sobre nosotros</span>
              <textarea value={site.about} onChange={(e) => ss({ about: e.target.value })} maxLength={800} rows={fit(site.about)} className={cell} />
            </label>
            <label className="block">
              <span className={lbl}>Áreas (emoji|título|texto, una por renglón)</span>
              <textarea value={site.areas} onChange={(e) => ss({ areas: e.target.value })} maxLength={600} rows={fit(site.areas)} className={cell} />
            </label>
            <label className="block">
              <span className={lbl}>Beneficios (uno por renglón)</span>
              <textarea value={site.bens} onChange={(e) => ss({ bens: e.target.value })} maxLength={600} rows={fit(site.bens)} className={cell} />
            </label>
            <label className="block">
              <span className={lbl}>Preguntas frecuentes (pregunta|respuesta, una por renglón)</span>
              <textarea value={site.faqs} onChange={(e) => ss({ faqs: e.target.value })} maxLength={2000} rows={fit(site.faqs)} className={cell} />
            </label>
            {site.nums && (
              <label className="block">
                <span className={lbl}>Números (número|texto)</span>
                <textarea value={site.nums} onChange={(e) => ss({ nums: e.target.value })} maxLength={200} rows={fit(site.nums)} className={cell} />
              </label>
            )}
            <button type="button" onClick={write} disabled={writing} className="chip !h-9 text-[13px]">
              {writing ? "Escribiendo…" : "↻ Escribir de nuevo"}
            </button>
          </div>
        )}
      </Step>

      <div className="sticky bottom-0 z-10 -mx-4 space-y-1.5 border-t border-[var(--gold-line)] bg-[#0d0b08]/95 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-3 backdrop-blur">
        {err && <p className="text-center text-sm text-red-300">{err}</p>}
        <button type="button" onClick={save} disabled={!site || pending || ban?.busy} className="btn btn-primary !min-h-12 w-full">
          {pending ? "Guardando…" : site ? "Guardar mi academia" : "Completá el paso 4 para guardar"}
        </button>
      </div>
    </div>
  );
}
