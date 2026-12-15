"use client";

import Link from "@/components/link";
import { useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { GiftCardView, type GiftCardLook } from "@/components/gift-card";
import { IconArrow, IconCheck, IconWhatsApp } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { GCMAX, gcFmt } from "@/lib/giftcard";
import { createClient } from "@/lib/supabase/client";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import { waLink } from "@/lib/whatsapp";
import type { GiftCfg } from "@/types/db";

type Svc = { id: string; name: string; price: number };
type Props = {
  slug: string;
  name: string;
  logo?: string;
  currency: string;
  cfg: GiftCfg;
  services: Svc[];
  mp: { auto: boolean; link: string } | null;
  bank: [string, string][];
  whatsapp: string;
};
type Done = GiftCardLook & { code: string; amount: number; charge: number; fmt: "digital" | "fisica"; pay: "mp" | "transfer" };

function Opt({ on, onClick, t, s }: { on: boolean; onClick: () => void; t: string; s?: string }) {
  return (
    <button type="button" onClick={onClick} className={`gc-opt ${on ? "on" : ""}`}>
      <i className="rd" />
      <span className="min-w-0 flex-1">
        <b className="block text-[14.5px] font-semibold">{t}</b>
        {s && <small className="muted block text-[12.5px] leading-snug">{s}</small>}
      </span>
    </button>
  );
}

export function GiftBuy(p: Props) {
  const c = p.cfg;
  const m = (c.montos ?? []).map(Number).filter((x) => x > 0);
  const $ = (n: number) => formatPrice(n, p.currency);
  const fisC = c.fis ? Math.max(0, Math.round(Number(c.fisCost) || 0)) : 0;
  const [k, setK] = useState<"monto" | "servicio">(m.length || c.libre || !c.svc ? "monto" : "servicio");
  const [a, setA] = useState<number | "otro">(m[0] ?? "otro");
  const [otro, setOtro] = useState("");
  const [sel, setSel] = useState("");
  const [f, setF] = useState<"digital" | "fisica">("digital");
  const [pay, setPay] = useState<"mp" | "transfer">(p.bank.length ? "transfer" : "mp");
  const [d, setD] = useState({ para: "", de: "", msg: "", tel: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  const svc = k === "servicio" ? p.services.find((s) => s.id === sel) : undefined;
  const A = k === "servicio" ? (svc?.price ?? 0) : a === "otro" ? Math.round(Number(otro) || 0) : a;
  const T = A + (f === "fisica" ? fisC : 0);
  const n = c.fis ? 1 : 0;

  if (done) return <GiftDone g={done} {...p} />;

  async function go() {
    setErr("");
    if (k === "servicio" && !svc) return setErr("Elegí el servicio que querés regalar.");
    if (!(A > 0)) return setErr("Elegí el monto.");
    if (k === "monto" && a === "otro" && A < (Number(c.min) || 0)) return setErr(`El monto mínimo es ${$(Number(c.min) || 0)}.`);
    if (!d.para.trim() || !d.de.trim()) return setErr("Completá «Para» y «De».");
    if (d.tel.replace(/\D/g, "").length < 8) return setErr("Escribí un WhatsApp válido.");
    setBusy(true);
    const { data, error } = await createClient().rpc("gc_buy", {
      p_slug: p.slug,
      p_kind: k,
      p_item: svc?.id ?? null,
      p_amount: A,
      p_de: d.de.trim(),
      p_para: d.para.trim(),
      p_msg: d.msg.trim(),
      p_tel: d.tel.trim(),
      p_fmt: f,
      p_pay: pay,
    });
    setBusy(false);
    if (error || !data) {
      const msg = String(error?.message ?? "");
      return setErr(
        msg.includes("MONTO")
          ? "Revisá el monto."
          : msg.includes("DESACT")
            ? "Las gift cards no están disponibles ahora."
            : msg.includes("DEMASIADAS")
              ? "Ya hay varias gift cards pedidas con ese WhatsApp. Escribinos para terminar la compra."
              : "No se pudo registrar. Probá de nuevo.",
      );
    }
    const r = data as { code: string; amount: number; charge: number };
    setDone({ code: r.code, kind: k, svc: svc?.name ?? "", amount: Number(r.amount) || A, charge: Number(r.charge) || T, para: d.para.trim(), de: d.de.trim(), msg: d.msg.trim(), fmt: f, pay });
    scrollTo({ top: 0 });
  }

  const sec = "card space-y-2.5 !rounded-xl px-3.5 py-3";
  const h = "font-head text-[15px] font-semibold";
  return (
    <section className="space-y-4 py-4">
      <Link href={`/${p.slug}`} className="muted text-sm">
        ← Volver
      </Link>
      <div>
        <h1 className="title-grad text-[30px] leading-tight">🎁 Regalá una gift card</h1>
        <p className="muted text-[14px]">Completá los datos y mirá cómo queda.</p>
      </div>
      {/* PC: la tarjeta queda fija a la izquierda y el formulario a la derecha. En el celular, uno abajo del otro. */}
      <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-8 lg:space-y-0">
      <div className="lg:sticky lg:top-24">
      <GiftCardView
        g={{ kind: k, svc: svc?.name ?? "Elegí qué regalar", amount: A, para: d.para, de: d.de, msg: d.msg }}
        logo={p.logo}
        name={p.name}
        currency={p.currency}
      />
      </div>
      <div className="space-y-4">

      <section className={sec}>
        <h2 className={h}>1 · ¿Qué querés regalar?</h2>
        <div className="grid grid-cols-2 gap-2">
          {(m.length > 0 || c.libre) && (
            <button type="button" onClick={() => setK("monto")} className={`chip justify-center ${k === "monto" ? "on" : ""}`}>
              💰 Un monto
            </button>
          )}
          {c.svc && p.services.length > 0 && (
            <button type="button" onClick={() => setK("servicio")} className={`chip justify-center ${k === "servicio" ? "on" : ""}`}>
              💅 Un servicio
            </button>
          )}
        </div>
        {k === "monto" ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              {m.map((x) => (
                <button key={x} type="button" onClick={() => setA(x)} className={`chip justify-center !px-2 ${a === x ? "on" : ""}`}>
                  {$(x)}
                </button>
              ))}
            </div>
            {c.libre && (
              <label className={`field ${a === "otro" ? "!border-[var(--pk)]" : ""}`}>
                <span className="muted">$</span>
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder={`Otro monto · mínimo ${$(Number(c.min) || 0)}`}
                  value={a === "otro" ? otro : ""}
                  onChange={(e) => {
                    setOtro(e.target.value);
                    if (e.target.value) setA("otro");
                  }}
                />
              </label>
            )}
          </>
        ) : (
          <>
            <p className="muted text-[12.5px] font-semibold">💅 Servicios</p>
            <div className="space-y-2">
              {p.services.map((s) => (
                <Opt key={s.id} on={sel === s.id} onClick={() => setSel(s.id)} t={s.name} s={$(s.price)} />
              ))}
            </div>
          </>
        )}
      </section>

      {c.fis && (
        <section className={sec}>
          <h2 className={h}>2 · ¿Cómo la querés?</h2>
          <Opt on={f === "digital"} onClick={() => setF("digital")} t="📲 Digital" s="Te llega un link para mandarla por WhatsApp." />
          <Opt
            on={f === "fisica"}
            onClick={() => setF("fisica")}
            t={`🎀 Impresa${fisC ? ` · +${$(fisC)}` : ""}`}
            s={`${c.fistxt || ""}${fisC ? ` La tarjeta impresa tiene un costo de ${$(fisC)}; el regalo sigue valiendo lo mismo.` : ""}`}
          />
        </section>
      )}

      <section className={sec}>
        <h2 className={h}>{n + 2} · Dedicatoria</h2>
        <div className="grid grid-cols-2 gap-2">
          <label className="field">
            <input placeholder="Para (quien la recibe) *" maxLength={GCMAX.para} value={d.para} onChange={(e) => setD({ ...d, para: e.target.value })} />
          </label>
          <label className="field">
            <input placeholder="De (quien la regala) *" maxLength={GCMAX.de} value={d.de} onChange={(e) => setD({ ...d, de: e.target.value })} />
          </label>
        </div>
        <label className="field !items-start">
          <textarea
            rows={2}
            maxLength={GCMAX.msg}
            placeholder="Dedicatoria (opcional, aparece en la tarjeta)"
            value={d.msg}
            onChange={(e) => setD({ ...d, msg: e.target.value })}
            className="w-full resize-none bg-transparent"
          />
          <small className="muted shrink-0 text-[11px]">
            {d.msg.length}/{GCMAX.msg}
          </small>
        </label>
        <label className="field">
          <input type="tel" maxLength={30} placeholder="Tu WhatsApp * (para mandarte la gift card)" value={d.tel} onChange={(e) => setD({ ...d, tel: e.target.value })} />
        </label>
      </section>

      <section className={sec}>
        <h2 className={h}>{n + 3} · Pago</h2>
        {p.mp && <Opt on={pay === "mp"} onClick={() => setPay("mp")} t="📱 Mercado Pago" s="Tarjetas o dinero en cuenta." />}
        {p.bank.length > 0 && <Opt on={pay === "transfer"} onClick={() => setPay("transfer")} t="🏦 Transferencia" s="Te mostramos los datos al confirmar." />}
        {f === "fisica" && fisC > 0 && (
          <div className="space-y-1 text-sm">
            <p className="flex justify-between">
              <span>Gift card</span>
              <b>{$(A)}</b>
            </p>
            <p className="flex justify-between">
              <span>Tarjeta impresa</span>
              <b>+{$(fisC)}</b>
            </p>
          </div>
        )}
        <div className="tot">
          <b>Total</b>
          <b>{$(T)}</b>
        </div>
      </section>

      {err && <p className="text-sm text-red-400">{err}</p>}
      <button type="button" disabled={busy} onClick={go} className="btn btn-primary">
        {busy ? "Registrando…" : "Comprar gift card"} <IconArrow />
      </button>
      <p className="muted text-center text-[12.5px]">
        Se activa cuando el local confirma el pago. Vale {Number(c.dias) > 0 ? `${c.dias} días desde que se activa` : "sin vencimiento"} y se usa al reservar online o en el local.
      </p>
      <Link href={`/${p.slug}`} className="btn btn-outline">
        ← Volver
      </Link>
      </div>
      </div>
    </section>
  );
}

function GiftDone({ g, ...p }: Props & { g: Done }) {
  const $ = (n: number) => formatPrice(n, p.currency);
  const T = Number(g.charge) || Number(g.amount);
  const mp = g.pay === "mp";
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const gift = g.kind === "servicio" && g.svc;
  const msg = [
    `🎁 *COMPRA DE GIFT CARD* · ${gcFmt(g.code)}`,
    "━━━━━━━━━━━━━━",
    `🎀 Para: ${g.para}`,
    `💜 De: ${g.de}`,
    `🎁 Regalo: ${gift ? `${g.svc} (${$(g.amount)})` : $(g.amount)}`,
    `📦 ${g.fmt === "fisica" ? "Impresa (la retiro en el local)" : "Digital"}`,
    ...(T > g.amount ? [`🎀 Tarjeta impresa: +${$(T - g.amount)}`] : []),
    `💳 ${mp ? "Mercado Pago" : "Transferencia"}: ${$(T)}`,
    "",
    "Adjunto el comprobante 🧾",
  ].join("\n");
  const steps = [
    mp ? "Pagá con Mercado Pago." : "Hacé la transferencia.",
    mp && p.mp?.auto ? "Cuando se acredita, se activa sola." : "Mandá el comprobante por WhatsApp.",
    g.fmt === "fisica" ? "Cuando se acredita, la imprimimos y la retirás en el local." : "Cuando se acredita, te mandamos el link de la gift card para regalar.",
  ];

  async function payMp() {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch(`${supabaseUrl}/functions/v1/mats-mp`, {
        method: "POST",
        headers: { "content-type": "application/json", apikey: supabaseKey, authorization: `Bearer ${supabaseKey}` },
        body: JSON.stringify({ action: "gift", slug: p.slug, code: g.code, back: location.href.startsWith("https://") ? `${location.origin}/${p.slug}/regalo/${gcFmt(g.code)}` : undefined }),
      });
      const j = await r.json();
      if (j.url) {
        window.location.assign(j.url);
        return;
      }
      setErr("No se pudo abrir Mercado Pago. Probá de nuevo o pagá por transferencia.");
    } catch {
      setErr("No se pudo conectar. Revisá tu internet y probá de nuevo.");
    }
    setBusy(false);
  }

  return (
    <section className="space-y-4 py-4">
      <div className="flex items-center gap-3">
        <span className="icn h-12 w-12 shrink-0">
          <IconCheck size={28} />
        </span>
        <div>
          <h1 className="title-grad text-[28px] leading-tight">¡Gift card pedida!</h1>
          <p className="muted text-[14px]">Se activa cuando se acredita el pago.</p>
        </div>
      </div>
      <GiftCardView g={g} logo={p.logo} name={p.name} currency={p.currency} />
      {mp ? (
        <section className="card space-y-2 !rounded-xl px-3.5 py-3">
          <h2 className="font-head text-[15px] font-semibold">📱 Pagá con Mercado Pago</h2>
          <p className="muted text-[13.5px]">Ingresá exactamente {$(T)}.</p>
          {p.mp?.auto ? (
            <button type="button" disabled={busy} onClick={payMp} className="btn btn-primary">
              {busy ? "Abriendo Mercado Pago…" : "Pagar con Mercado Pago"} <IconArrow />
            </button>
          ) : (
            p.mp?.link && (
              <a className="btn btn-primary" href={p.mp.link} target="_blank" rel="noopener">
                Pagar con Mercado Pago <IconArrow />
              </a>
            )
          )}
          {err && <p className="text-sm text-red-300">{err}</p>}
        </section>
      ) : (
        <section className="card space-y-2 !rounded-xl px-3.5 py-3">
          <h2 className="font-head text-[15px] font-semibold">🏦 Transferí {$(T)}</h2>
          {p.bank.map(([l, v]) => (
            <div key={l} className="flex items-center justify-between gap-2 border-t border-[var(--hair)] pt-2 text-sm">
              <span className="min-w-0">
                <small className="muted block text-[11.5px]">{l}</small>
                <b className="break-all">{v}</b>
              </span>
              <CopyButton value={v} compact />
            </div>
          ))}
        </section>
      )}
      <section className="card space-y-2 !rounded-xl px-3.5 py-3">
        <h2 className="font-head text-[15px] font-semibold">📋 ¿Qué sigue?</h2>
        {steps.map((s, i) => (
          <p key={i} className="flex items-start gap-2.5 text-[14px]">
            <span className="icn h-6 w-6 shrink-0 text-[12px] font-bold">{i + 1}</span>
            {s}
          </p>
        ))}
      </section>
      {p.whatsapp && (
        <a
          className="btn btn-primary"
          href={waLink(p.whatsapp, msg)}
          target="_blank"
          rel="noopener"
          onClick={() => {
            createClient()
              .rpc("gc_wa", { p_slug: p.slug, p_code: g.code })
              .then(
                () => {},
                () => {},
              );
          }}
        >
          <IconWhatsApp size={22} /> Enviar comprobante por WhatsApp <IconArrow />
        </a>
      )}
      <Link href={`/${p.slug}`} className="btn btn-outline">
        Volver
      </Link>
    </section>
  );
}
