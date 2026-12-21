"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveRules } from "@/app/[slug]/admin/agenda/rules-actions";
import { buildFaq, depOf, buildPolicies, buildPolicy, DEFAULT_ANSWERS, type CustomKey, type RestPay, type RulesAnswers, type RulesContext } from "@/lib/rules";

type Current = { policy: string; policies: string; faq: { q: string; a: string }[]; studio: boolean };

/** Alto del cuadro según el texto, para leerlo entero sin desplazarse adentro. */
const fit = (t: string) => Math.min(16, Math.max(2, t.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 36)), 0)));

/** Una pregunta numerada con sus opciones. */
function Q({ n, t, hint, children }: { n: number; t: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 rounded-2xl border border-[var(--hair)] p-3">
      <div className="flex items-start gap-2">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full [background:var(--metal)] text-[12px] font-bold text-[#17130b]">{n}</span>
        <div className="min-w-0">
          <b className="block text-[14px] leading-snug">{t}</b>
          {hint && <small className="muted block text-[12px] leading-snug">{hint}</small>}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  )
}

/** «Armá las reglas de tu tienda en 1 minuto»: preguntas con toques → textos listos para revisar y guardar. */
export function RulesWizard({ slug, ctx, start, current }: { slug: string; ctx: RulesContext; start: Partial<RulesAnswers>; current: Current }) {
  const router = useRouter();
  const [step, setStep] = useState<"intro" | "ask" | "review" | "done">("intro");
  const [a, setA] = useState<RulesAnswers>({ ...DEFAULT_ANSWERS, ...start });
  const [policy, setPolicy] = useState("");
  const [policies, setPolicies] = useState("");
  const [faq, setFaq] = useState<{ q: string; a: string }[]>([]);
  const [use, setUse] = useState({ policy: true, policies: true, faq: true });
  const [err, setErr] = useState("");
  const [pending, run] = useTransition();
  const set = (p: Partial<RulesAnswers>) => setA((x) => ({ ...x, ...p }));

  function review() {
    // Si el dueño escribió su seña con un % (o «sin seña»), ese es el % que se cobra online.
    const d = depOf(a.custom?.dep);
    const b = d === null ? a : { ...a, dep: d };
    if (b !== a) setA(b);
    setPolicy(buildPolicy(b));
    setPolicies(buildPolicies(b, ctx));
    setFaq(buildFaq(b, ctx));
    // Lo que el dueño ya escribió no se pisa salvo que lo tilde.
    setUse({ policy: !current.policy.trim(), policies: !current.policies.trim(), faq: !current.faq.length });
    setStep("review");
  }

  function save() {
    setErr("");
    run(async () => {
      const r = await saveRules(slug, {
        dep: a.dep,
        hours: a.hours,
        self: a.self,
        ...(use.policy ? { policy } : {}),
        ...(current.studio && use.policies ? { policies } : {}),
        ...(current.studio && use.faq ? { faq: faq.filter((x) => x.q.trim() && x.a.trim()) } : {}),
      });
      if (!r.ok) return setErr(r.error ?? "Error");
      setStep("done");
      router.refresh();
    });
  }

  const chip = (on: boolean) => `chip !h-10 justify-center !px-3 text-[13px] ${on ? "!border-[var(--pk)] !bg-[color-mix(in_srgb,var(--pk)_14%,transparent)] text-[var(--ink)]" : "text-[var(--soft)]"}`;
  const CK: Partial<Record<keyof RulesAnswers, CustomKey>> = { dep: "dep", hours: "change", self: "change", depFate: "fate", late: "late", noshow: "noshow", company: "company" };
  const cust = (k: CustomKey) => a.custom?.[k];
  const setCust = (k: CustomKey, v: string | undefined) => setA((x) => ({ ...x, custom: { ...x.custom, [k]: v } }));
  const pick = <K extends keyof RulesAnswers>(k: K, opts: [RulesAnswers[K], string][]) =>
    opts.map(([v, l]) => (
      <button
        key={String(v)}
        type="button"
        onClick={() => {
          set({ [k]: v } as Partial<RulesAnswers>);
          const c = CK[k];
          if (c && cust(c) !== undefined) setCust(c, undefined);
        }}
        className={chip(a[k] === v && (CK[k] ? cust(CK[k]!) === undefined : true))}
      >
        {l}
      </button>
    ));
  /** «✏️ Otra»: el dueño escribe su regla con sus palabras (reemplaza la frase armada de esa pregunta). */
  const other = (k: CustomKey, ph: string) => (
    <>
      <button type="button" onClick={() => setCust(k, cust(k) === undefined ? "" : undefined)} className={chip(cust(k) !== undefined)}>
        ✏️ Otra
      </button>
      {cust(k) !== undefined && <textarea autoFocus value={cust(k)} onChange={(e) => setCust(k, e.target.value)} maxLength={300} rows={2} placeholder={ph} className="mt-1 w-full rounded-xl border border-[var(--pk)] bg-black/30 px-3 py-2 text-[13.5px]" />}
    </>
  );
  const toggleRest = (r: RestPay) => set({ rest: a.rest.includes(r) ? a.rest.filter((x) => x !== r) : [...a.rest, r] });
  const cell = "w-full rounded-xl border border-[var(--hair)] bg-black/30 px-3 py-2 text-[13.5px] leading-snug";
  const block = (k: keyof typeof use, title: string, had: boolean, body: React.ReactNode) => (
    <div className="space-y-2 rounded-2xl border border-[var(--gold-line)] p-3">
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={use[k]} onChange={(e) => setUse((u) => ({ ...u, [k]: e.target.checked }))} className="mt-1 h-4 w-4 accent-[var(--pk)]" />
        <span className="min-w-0">
          <b className="block text-[14px]">{title}</b>
          {had && <small className="block text-[12px] text-amber-200">Ya tenés uno escrito: tildá para reemplazarlo por este.</small>}
        </span>
      </label>
      {use[k] && body}
    </div>
  );

  if (step === "intro")
    return (
      <div className="card max-w-xl space-y-2.5 border-[var(--gold-line)] p-4">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl [background:var(--metal)] text-[20px]">⚡</span>
          <div className="min-w-0 space-y-0.5">
            <b className="block text-[15px]">Armá las reglas de tu tienda en 1 minuto</b>
            <p className="text-[12.5px] leading-snug text-[var(--soft)]">Contestá unas preguntas tocando opciones y te escribimos la política de turnos, las condiciones del local y las preguntas frecuentes. También deja configurados la seña y los plazos para cambiar o cancelar. Revisás todo antes de guardar.</p>
          </div>
        </div>
        <button type="button" onClick={() => setStep("ask")} className="btn btn-primary !min-h-12 w-full">
          ⚡ Empezar
        </button>
      </div>
    );

  if (step === "done")
    return (
      <div className="card max-w-xl space-y-2 border-emerald-400/40 p-4">
        <b className="block text-[15px]">✓ Reglas guardadas</b>
        <p className="muted text-[13px]">Ya se ven en tu tienda y al reservar. Podés cambiarlas cuando quieras acá abajo (política de turnos) y en Vidriera (condiciones y preguntas).</p>
        <button type="button" onClick={() => setStep("ask")} className="chip !h-9 text-[13px]">
          Volver a armarlas
        </button>
      </div>
    );

  return (
    <div className="card max-w-xl space-y-3 border-[var(--gold-line)] p-4">
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setStep(step === "review" ? "ask" : "intro")} className="chip !h-9 !px-3 text-[13px]">
          ← Volver
        </button>
        <b className="text-[15px]">⚡ {step === "ask" ? "Reglas de tu tienda" : "Así quedan tus reglas"}</b>
      </div>

      {step === "ask" && (
        <>
          <Q n={1} t="¿Pedís seña para reservar?" hint="Es el porcentaje que el cliente paga online para confirmar el turno.">
            {pick("dep", [
              [0, "Sin seña"],
              [20, "20%"],
              [30, "30%"],
              [50, "50%"],
              [100, "Total"],
            ])}
            {other("dep", "Escribí cómo es tu seña. Ej: Se abona una seña de $5.000 por transferencia.")}
          </Q>
          <Q n={2} t="¿Hasta cuántas horas antes se puede cambiar o cancelar?">
            {pick("hours", [
              [12, "12 h"],
              [24, "24 h"],
              [48, "48 h"],
              [72, "72 h"],
            ])}
            {other("change", "Ej: Los cambios se avisan con 2 días de anticipación por WhatsApp.")}
          </Q>
          <Q n={3} t="¿El cliente puede cambiar o cancelar solo, desde el link de su turno?" hint="Si elegís que no, tiene que escribirte por WhatsApp.">
            {pick("self", [
              [true, "Sí, solo"],
              [false, "No, que me escriba"],
            ])}
          </Q>
          {a.dep > 0 && (
            <Q n={4} t="Si cancela a tiempo, ¿qué pasa con la seña?">
              {pick("depFate", [
                ["favor", "Queda a favor"],
                ["devuelve", "Se devuelve"],
                ["pierde", "No se devuelve"],
              ])}
              {a.depFate === "favor" &&
                ([15, 30, 60] as const).map((d) => (
                  <button key={d} type="button" onClick={() => set({ favorDays: d })} className={chip(a.favorDays === d)}>
                    Por {d} días
                  </button>
                ))}
              {other("fate", "Ej: La seña se usa como crédito para otro servicio.")}
            </Q>
          )}
          <Q n={a.dep > 0 ? 5 : 4} t="¿Cuánta tolerancia das si llega tarde?">
            {pick("late", [
              [0, "Ninguna"],
              [10, "10 min"],
              [15, "15 min"],
              [20, "20 min"],
            ])}
            {other("late", "Ej: Si llegás tarde, se atiende el tiempo que queda del turno.")}
          </Q>
          <Q n={a.dep > 0 ? 6 : 5} t="Si no viene y no avisa…">
            {pick("noshow", [
              ["pierde", a.dep > 0 ? "Pierde la seña" : "Le pido que reprograme"],
              ["sena", "La próxima vez paga seña"],
              ["nada", "No pongo regla"],
            ])}
            {other("noshow", "Ej: Si no venís sin avisar, la próxima reserva se paga completa.")}
          </Q>
          <Q n={a.dep > 0 ? 7 : 6} t="¿Puede venir acompañado?">
            {pick("company", [
              ["si", "Sí"],
              ["no", "Sin acompañantes"],
              ["menores", "Menores con un adulto"],
            ])}
            {other("company", "Ej: Podés venir con una persona; no se admiten mascotas.")}
          </Q>
          <Q n={a.dep > 0 ? 8 : 7} t={a.dep > 0 ? "¿Cómo se paga el resto en el local?" : "¿Cómo se paga en el local?"} hint="Podés elegir varias.">
            {(["efectivo", "transferencia", "mp", "tarjeta"] as RestPay[]).map((r) => (
              <button key={r} type="button" onClick={() => toggleRest(r)} className={chip(a.rest.includes(r))}>
                {a.rest.includes(r) ? "✓ " : ""}
                {r === "mp" ? "Mercado Pago" : r.charAt(0).toUpperCase() + r.slice(1)}
              </button>
            ))}
            {other("rest", "Ej: El resto se abona en efectivo con 10% de descuento.")}
          </Q>
          <button type="button" onClick={review} className="btn btn-primary !min-h-12 w-full">
            Ver cómo quedan los textos
          </button>
        </>
      )}

      {step === "review" && (
        <>
          <p className="muted text-[12.5px]">
            Se guarda: seña <b className="text-[var(--ink)]">{a.dep ? `${a.dep}%` : "no"}</b> · cambios hasta <b className="text-[var(--ink)]">{a.hours} h</b> antes · el cliente {a.self ? "puede" : "no puede"} cambiar solo. Tocá cualquier texto para corregirlo.{a.custom?.dep && depOf(a.custom.dep) === null && a.dep > 0 && <span className="mt-1 block text-amber-300">Ojo: al reservar online se cobra un porcentaje. Tu texto no dice un %, así que se cobra el {a.dep}% que estaba elegido. Si querés otro, volvé y tocá una opción o escribí el % en tu texto.</span>}
          </p>
          {block("policy", "Política de turnos (se ve al reservar y pagar)", !!current.policy.trim(), <textarea value={policy} onChange={(e) => setPolicy(e.target.value)} maxLength={1000} rows={fit(policy)} className={cell} />)}
          {current.studio ? (
            <>
              {block("policies", "Condiciones del local (sección de tu tienda)", !!current.policies.trim(), <textarea value={policies} onChange={(e) => setPolicies(e.target.value)} maxLength={1200} rows={fit(policies)} className={cell} />)}
              {block(
                "faq",
                "Preguntas frecuentes",
                current.faq.length > 0,
                <div className="space-y-2">
                  {faq.map((f, i) => (
                    <div key={i} className="space-y-1 rounded-xl border border-[var(--hair)] p-2">
                      <input value={f.q} onChange={(e) => setFaq((xs) => xs.map((x, k) => (k === i ? { ...x, q: e.target.value } : x)))} maxLength={120} className={`${cell} font-semibold`} />
                      <textarea value={f.a} onChange={(e) => setFaq((xs) => xs.map((x, k) => (k === i ? { ...x, a: e.target.value } : x)))} maxLength={400} rows={fit(f.a)} className={cell} />
                    </div>
                  ))}
                </div>,
              )}
            </>
          ) : (
            <p className="muted text-[12px]">Las condiciones y preguntas frecuentes en la tienda vienen en planes con «Vidriera». La política de turnos se guarda igual.</p>
          )}
          {err && <p className="text-sm text-red-300">{err}</p>}
          <button type="button" onClick={save} disabled={pending} className="btn btn-primary !min-h-12 w-full">
            {pending ? "Guardando…" : "Guardar todo"}
          </button>
        </>
      )}
    </div>
  );
}
