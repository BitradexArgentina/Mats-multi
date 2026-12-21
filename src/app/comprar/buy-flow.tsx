"use client";

import Link from "@/components/link";
import { useEffect, useMemo, useState } from "react";
import { deviceId, toSlug } from "@/app/empezar/signup-form";
import { formatPrice } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import type { MatsBank } from "@/types/db";
import { waPhone } from "@/lib/whatsapp";

export type BuyPlan = { k: string; label: string; hint: string; price: number; pros: number; proPrice: number; lim?: string };

const ERR: Record<string, string> = {
  PLAN: "Ese plan ya no está disponible. Elegí otro.",
  FALTAN_DATOS: "Completá el nombre del negocio y tu nombre.",
  LINK_INVALIDO: "El link solo puede tener letras minúsculas, números y guiones (de 3 a 30).",
  LINK_USADO: "Ese link ya está en uso. Probá con otro (por ejemplo, sumale tu ciudad).",
  EMAIL_INVALIDO: "Revisá el email.",
  TELEFONO_INVALIDO: "Revisá el WhatsApp: con código de área, sin 0 ni 15.",
  DEMASIADAS_SOLICITUDES: "Hay muchas altas en este momento. Probá de nuevo en unos minutos.",
  EMAIL_USADO: "Ese email ya tiene una cuenta en Multi Mats. Entrá a tu panel y pagá el plan desde ahí, o escribinos.",
  FALTA_COMPROBANTE: "Falta el comprobante de la transferencia.",
  DEMASIADOS: "Ya mandaste varios comprobantes hoy. Escribinos por WhatsApp.",
};
const errText = (m: string) => {
  const k = Object.keys(ERR).find((x) => m.includes(x));
  return k ? ERR[k] : "No se pudo completar. Probá de nuevo o escribinos por WhatsApp.";
};

type Made = { slug: string; id: string; email: string; amount: number };

/** Achica la foto del comprobante si hace falta (el depósito acepta JPG, PNG o WebP de hasta 5 MB). */
async function receiptBlob(f: File): Promise<{ blob: Blob; ext: string }> {
  const ok = ["image/jpeg", "image/png", "image/webp"].includes(f.type);
  if (ok && f.size <= 4_800_000) return { blob: f, ext: f.type.split("/")[1].replace("jpeg", "jpg") };
  const img = await createImageBitmap(f);
  const s = Math.min(1, 1800 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * s);
  c.height = Math.round(img.height * s);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error("img"))), "image/jpeg", 0.85));
  return { blob, ext: "jpg" };
}

export function BuyFlow({ plans, mp, wa, months, bank, tpct = 3 }: { plans: BuyPlan[]; mp: boolean; wa: string; months: number; bank: MatsBank; tpct?: number }) {
  const [step, setStep] = useState(1);
  const [k, setK] = useState(plans.find((p) => p.k === "pro")?.k ?? plans[0].k);
  const [extra, setExtra] = useState(0);
  const [year, setYear] = useState(false);
  const [d, setD] = useState({ name: "", slug: "", owner: "", email: "", phone: "" });
  const [touched, setTouched] = useState(false);
  const [pay, setPay] = useState<"mp" | "tr">(mp ? "mp" : "tr");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [made, setMade] = useState<Made | null>(null);
  const [done, setDone] = useState<{ url: string } | null>(null);
  const hasBank = Boolean(bank.alias || bank.cbu);

  // Plan y profesionales extra que vienen de la página de ventas (?plan=pro&extra=1&anual=1).
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const p = q.get("plan");
    const x = Math.max(0, Math.min(30, Number(q.get("extra")) || 0));
    const t = setTimeout(() => {
      if (p && plans.some((v) => v.k === p)) setK(p);
      if (x) setExtra(x);
      if (q.get("anual") === "1" && months < 12) setYear(true);
    }, 0);
    return () => clearTimeout(t);
  }, [plans, months]);
  // Al volver atrás con el navegador, vuelve al paso anterior en vez de salir.
  useEffect(() => {
    const on = () => setStep(Number(location.hash.replace("#paso", "")) || 1);
    window.addEventListener("popstate", on);
    return () => window.removeEventListener("popstate", on);
  }, []);
  const go = (n: number) => {
    setErr("");
    history.pushState(null, "", `#paso${n}`);
    setStep(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const plan = plans.find((p) => p.k === k) ?? plans[0];
  const per = year ? months : 1;
  // Plan sin profesionales extra (lo apaga Mats en Planes): no se suman aunque vengan en el link.
  const xtra = plan.proPrice > 0 ? extra : 0;
  const monthly = plan.price + xtra * plan.proPrice;
  const total = (made?.amount ?? monthly) * per;
  // Por transferencia, Mats descuenta un % extra (la base calcula el mismo importe).
  const tTotal = tpct > 0 ? Math.round((total * (100 - tpct)) / 100) : total;
  const link = touched ? d.slug : toSlug(d.name);
  const detail = useMemo(
    () => `Plan ${plan.label} · ${plan.pros + xtra} profesional${plan.pros + xtra === 1 ? "" : "es"}${xtra ? ` (${xtra} extra)` : ""} · ${year ? `1 año (${months} meses)` : "1 mes"}`,
    [plan, xtra, year, months],
  );
  const field = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-3 text-[15px] text-[var(--ink)]";

  /** Crea la tienda (una sola vez) y entra con el usuario nuevo. */
  async function ensureStore(): Promise<Made> {
    if (made) return made;
    const sb = createClient();
    const { data, error } = await sb.rpc("plan_buy", {
      p_business: d.name,
      p_slug: link,
      p_owner: d.owner,
      p_email: d.email.trim().toLowerCase(),
      p_phone: d.phone,
      p_tier: plan.k,
      p_extra: xtra,
      p_device: deviceId(),
    });
    if (error || !data?.ok) throw new Error(error?.message ?? "ERROR");
    await sb.auth.signOut({ scope: "local" }).catch(() => {});
    await sb.auth.signInWithPassword({ email: data.email, password: data.pass });
    const m = { slug: data.slug, id: data.id, email: data.email, amount: Number(data.amount ?? monthly) };
    setMade(m);
    return m;
  }

  async function payMp() {
    setBusy("Abriendo Mercado Pago…");
    setErr("");
    try {
      const m = await ensureStore();
      const r = await fetch(`${supabaseUrl}/functions/v1/mats-mp`, {
        method: "POST",
        headers: { "content-type": "application/json", apikey: supabaseKey, authorization: `Bearer ${supabaseKey}` },
        body: JSON.stringify({ action: "abono", slug: m.slug, period: year ? "year" : "month", back: location.origin.startsWith("https://") ? `${location.origin}/${m.slug}/admin?bienvenida=1` : undefined }),
      });
      const j = await r.json();
      if (j.url) {
        location.href = j.url;
        return;
      }
      setErr("Tu tienda ya está creada, pero no se pudo abrir Mercado Pago. Probá de nuevo o elegí transferencia.");
    } catch (e) {
      setErr(errText(String((e as Error).message)));
    }
    setBusy("");
  }

  async function payTransfer() {
    if (!file) {
      setErr("Subí la foto o captura del comprobante para terminar. Sin comprobante no se puede activar el plan.");
      return;
    }
    setBusy("Enviando comprobante…");
    setErr("");
    try {
      const m = await ensureStore();
      const sb = createClient();
      const { blob, ext } = await receiptBlob(file);
      const path = `${m.id}/abono/comprobante-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const up = await sb.storage.from("media").upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: false });
      if (up.error) throw new Error("SUBIDA");
      const { error } = await sb.rpc("abono_transfer", { p_business: m.id, p_path: path, p_year: year, p_note: detail });
      if (error) throw new Error(error.message);
      setDone({ url: sb.storage.from("media").getPublicUrl(path).data.publicUrl });
      // El panel se habilita recién cuando Mats aprueba el pago: el acceso llega por mail en ese momento.
      await sb.auth.signOut({ scope: "local" }).catch(() => {});
      history.replaceState(null, "", "#listo");
    } catch (e) {
      const msg = String((e as Error).message);
      setErr(msg === "SUBIDA" ? "No se pudo subir el comprobante. Probá con una captura de pantalla (JPG o PNG)." : errText(msg));
    }
    setBusy("");
  }

  if (done && made) {
    const text = `Hola Mats! Contraté Multi Mats por transferencia.\nNegocio: ${d.name}\nTienda: ${location.origin}/${made.slug}\n${detail}\nTotal: ${formatPrice(tTotal, "ARS")}\nComprobante: ${done.url}`;
    return (
      <div className="card space-y-4 p-5 text-center">
        <h2 className="title-grad text-[28px]">¡Recibimos tu comprobante!</h2>
        <p className="text-[14.5px] text-[var(--soft)]">
          Tu tienda <b className="text-[var(--ink)]">/{made.slug}</b> ya está reservada. Revisamos la transferencia y, apenas la aprobamos, te mandamos el usuario y la contraseña a <b className="text-[var(--ink)]">{made.email}</b>.
        </p>
        <p className="text-[13px] text-[var(--soft)]">Normalmente lo aprobamos en el día. Si querés acelerarlo, avisanos por WhatsApp.</p>
        {wa && (
          <a href={`https://wa.me/${waPhone(wa)}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="btn btn-primary !min-h-14">
            Avisar por WhatsApp con el comprobante
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ol className="grid grid-cols-3 gap-2 text-center text-[12px]">
        {["Plan", "Tus datos", "Pago"].map((t, i) => (
          <li key={t} className={`rounded-full border px-2 py-1.5 ${step === i + 1 ? "border-[var(--pk)] text-[var(--pk)]" : step > i + 1 ? "border-[var(--line)] text-[var(--ink)]" : "border-[var(--hair)] text-[var(--soft)]"}`}>
            {i + 1}. {t}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <div className="space-y-3">
          {plans.map((p) => (
            <button type="button" key={p.k} onClick={() => setK(p.k)} className={`card flex w-full items-start gap-3 p-4 text-left ${k === p.k ? "!border-[var(--pk)]" : ""}`}>
              <span className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${k === p.k ? "border-[var(--pk)]" : "border-[var(--line)]"}`}>
                {k === p.k && <span className="h-2.5 w-2.5 rounded-full bg-[var(--pk)]" />}
              </span>
              <span className="min-w-0 flex-1">
                <b className="block text-[15px] font-semibold">{p.label}</b>
                <small className="block text-[12.5px] leading-snug text-[var(--soft)]">{p.hint}</small>
                <small className="block text-[12.5px] text-[var(--soft)]">
                  {p.lim ? p.lim : `Incluye ${p.pros} profesional${p.pros === 1 ? "" : "es"}`}
                </small>
              </span>
              <b className="price shrink-0 text-[18px]">{formatPrice(p.price, "ARS")}</b>
            </button>
          ))}
          {plan.proPrice > 0 && (
            <div className="card flex items-center justify-between gap-3 p-4">
              <span>
                <b className="block text-[14.5px]">Profesionales extra</b>
                <small className="text-[12.5px] text-[var(--soft)]">{formatPrice(plan.proPrice, "ARS")} por mes cada uno</small>
              </span>
              <span className="flex items-center gap-2">
                <button type="button" aria-label="Quitar" disabled={!extra} onClick={() => setExtra((n) => Math.max(0, n - 1))} className="grid h-10 w-10 place-items-center rounded-full border border-[var(--line)] text-lg disabled:opacity-30">
                  −
                </button>
                <b className="w-6 text-center">{extra}</b>
                <button type="button" aria-label="Sumar" onClick={() => setExtra((n) => Math.min(30, n + 1))} className="grid h-10 w-10 place-items-center rounded-full border border-[var(--pk)] text-lg text-[var(--pk)]">
                  +
                </button>
              </span>
            </div>
          )}
          {months < 12 && (
            <div className="grid grid-cols-2 gap-2">
              {[false, true].map((y) => (
                <button type="button" key={String(y)} onClick={() => setYear(y)} className={`rounded-xl border p-3 text-left ${year === y ? "border-[var(--pk)] bg-[var(--s1)]" : "border-[var(--line)]"}`}>
                  <b className="block text-[14px]">{y ? "Pago anual" : "Pago mensual"}</b>
                  <small className="text-[12px] text-[var(--soft)]">{y ? `Pagás ${months} meses, ${12 - months} gratis` : "Renovás cada mes"}</small>
                </button>
              ))}
            </div>
          )}
          <Total detail={detail} total={total} />
          <button type="button" onClick={() => go(2)} className="btn btn-primary !min-h-14 w-full text-[16px]">
            Continuar
          </button>
        </div>
      )}

      {step === 2 && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            go(3);
          }}
        >
          <label className="block space-y-1 text-sm">
            <span className="muted">Nombre del negocio</span>
            <input required maxLength={60} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="Estética Sofía" className={field} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="muted">Link de tu tienda</span>
            <div className="flex items-center rounded-xl border border-[var(--line)] bg-[var(--s1)] pl-3">
              <span className="text-[13px] text-[var(--soft)]">…/</span>
              <input
                required
                minLength={3}
                value={link}
                onChange={(e) => {
                  setTouched(true);
                  setD({ ...d, slug: toSlug(e.target.value) });
                }}
                placeholder="estetica-sofia"
                className="min-w-0 flex-1 bg-transparent p-3 text-[15px] text-[var(--ink)] outline-none"
              />
            </div>
          </label>
          <label className="block space-y-1 text-sm">
            <span className="muted">Tu nombre</span>
            <input required maxLength={60} value={d.owner} onChange={(e) => setD({ ...d, owner: e.target.value })} className={field} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="muted">Email (va a ser tu usuario)</span>
            <input type="email" required maxLength={120} value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} className={field} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="muted">WhatsApp</span>
            <input type="tel" required inputMode="tel" placeholder="11 2233 4455" value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} className={field} />
          </label>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <button type="button" onClick={() => history.back()} className="btn btn-outline !min-h-14 px-5">
              Volver
            </button>
            <button className="btn btn-primary !min-h-14 text-[16px]">Continuar al pago</button>
          </div>
        </form>
      )}

      {step === 3 && (
        <div className="space-y-3">
          <Total detail={detail} total={pay === "tr" ? tTotal : total} was={pay === "tr" && tTotal < total ? total : 0} />
          <div className={`grid gap-2 ${mp ? "grid-cols-2" : "grid-cols-1"}`}>
            {mp && (
              <button type="button" onClick={() => setPay("mp")} className={`rounded-xl border p-3 text-left ${pay === "mp" ? "border-[var(--pk)] bg-[var(--s1)]" : "border-[var(--line)]"}`}>
                <b className="block text-[14px]">Mercado Pago</b>
                <small className="text-[12px] text-[var(--soft)]">Tarjeta o dinero en cuenta. Se activa al instante.</small>
              </button>
            )}
            <button type="button" onClick={() => setPay("tr")} className={`rounded-xl border p-3 text-left ${pay === "tr" ? "border-[var(--pk)] bg-[var(--s1)]" : "border-[var(--line)]"}`}>
              <b className="block text-[14px]">Transferencia{tpct > 0 ? ` · ${tpct}% menos` : ""}</b>
              <small className="text-[12px] text-[var(--soft)]">{tpct > 0 ? `Pagás ${formatPrice(tTotal, "ARS")}. ` : ""}Se activa cuando aprobamos el comprobante.</small>
            </button>
          </div>

          {pay === "mp" ? (
            <button type="button" disabled={!!busy} onClick={payMp} className="btn btn-primary !min-h-14 w-full text-[16px]">
              {busy || `Pagar ${formatPrice(total, "ARS")} con Mercado Pago`}
            </button>
          ) : hasBank ? (
            <div className="space-y-3">
              <div className="card space-y-2 p-4 text-[14px]">
                <b className="eyebrow block">Datos para transferir</b>
                {(
                  [
                    ["Alias", bank.alias],
                    ["CBU / CVU", bank.cbu],
                    ["Titular", bank.titular],
                    ["Banco", bank.banco],
                    ["CUIT", bank.cuit],
                  ] as const
                )
                  .filter(([, v]) => v)
                  .map(([t, v]) => (
                    <div key={t} className="flex items-center justify-between gap-3 border-b border-[var(--hair)] pb-2 last:border-0 last:pb-0">
                      <span className="text-[var(--soft)]">{t}</span>
                      <button type="button" onClick={() => navigator.clipboard?.writeText(String(v))} className="min-w-0 truncate text-right font-semibold" title="Copiar">
                        {v} <span className="text-[11px] text-[var(--pk)]">copiar</span>
                      </button>
                    </div>
                  ))}
                <p className="pt-1 text-[12.5px] text-[var(--soft)]">Transferí exactamente {formatPrice(tTotal, "ARS")}{tpct > 0 ? ` (ya tiene ${tpct}% de descuento)` : ""}.</p>
              </div>
              <label className="card block cursor-pointer space-y-1 border-dashed p-4 text-center">
                <b className="block text-[14.5px]">{file ? `✓ ${file.name}` : "Subí el comprobante (obligatorio)"}</b>
                <small className="block text-[12.5px] text-[var(--soft)]">Foto o captura de pantalla de la transferencia.</small>
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </label>
              <button type="button" disabled={!!busy || !file} onClick={payTransfer} className="btn btn-primary !min-h-14 w-full text-[16px] disabled:opacity-50">
                {busy || "Enviar comprobante"}
              </button>
            </div>
          ) : (
            <p className="card p-4 text-sm text-[var(--soft)]">
              Los datos para transferir se están cargando.{" "}
              {wa && (
                <a className="text-[var(--pk)] underline" href={`https://wa.me/${waPhone(wa)}?text=${encodeURIComponent(`Hola! Quiero contratar Multi Mats por transferencia. ${detail}`)}`} target="_blank" rel="noreferrer">
                  Pedilos por WhatsApp
                </a>
              )}
            </p>
          )}
          {err && <p className="card border-red-400/40 p-3 text-sm text-red-300">{err}</p>}
          {!made && (
            <button type="button" onClick={() => history.back()} className="block w-full text-center text-[13px] text-[var(--soft)]">
              Volver a mis datos
            </button>
          )}
          <p className="muted text-center text-xs">Sin comisión por venta. Lo que cobrás es 100% tuyo.</p>
        </div>
      )}
    </div>
  );
}

function Total({ detail, total, was = 0 }: { detail: string; total: number; was?: number }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-black/30 p-4">
      <small className="text-[12.5px] leading-snug text-[var(--soft)]">{detail}</small>
      <span className="shrink-0 text-right leading-tight">
        {was > 0 && <s className="block text-[12px] text-[var(--soft)]">{formatPrice(was, "ARS")}</s>}
        <b className="price text-[22px]">{formatPrice(total, "ARS")}</b>
      </span>
    </div>
  );
}
