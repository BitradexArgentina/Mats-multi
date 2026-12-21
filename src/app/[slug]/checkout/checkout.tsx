"use client";

import { BrandLogo } from "@/components/brand-logo";
import Link from "@/components/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "@/components/cart";
import { IconArrow, IconBack, IconBank, IconCal, IconCard, IconCart, IconCheck, IconCoins, IconDoc, IconLock, IconMail, IconPhone, IconPin, IconTag, IconUser } from "@/components/icons";
import { LineItem } from "@/components/line-item";
import { formatPrice } from "@/lib/format";
import { deposit } from "@/lib/slots";
import { createClient } from "@/lib/supabase/client";
import { gcClean, gcFmt } from "@/lib/giftcard";
import { Recs, type Rec } from "@/components/recs";
import type { BookingConfig } from "@/types/db";

type Code = {
  code: string;
  amount: number;
  label: string;
  kind: "cupon" | "giftcard";
  balance?: number;
  svc?: string;
};
const gcKey = (slug: string) => `mats-gc-${slug}`;

/** Igual que Luciana: primero mira la gift card para dar el mensaje justo, después calcula cuánto cubre. */
async function lookGift(slug: string, raw: string, total: number): Promise<Code | string> {
  const c = gcClean(raw);
  if (c.length < 6) return "Escribí el código completo.";
  const sb = createClient();
  const { data: v } = await sb.rpc("gc_view", { p_slug: slug, p_code: c });
  const g = v as {
    status: string;
    balance: number;
    svc: string;
    kind: string;
  } | null;
  if (!g) return "Ese código no existe. Revisalo, por favor.";
  if (g.status === "pendiente") return "Esa gift card todavía no está activa: falta que el local confirme el pago.";
  if (g.status === "anulada") return "Esa gift card fue anulada.";
  if (g.status === "vencida") return "Esa gift card está vencida.";
  if (!(Number(g.balance) > 0) || g.status === "usada") return "Esa gift card ya no tiene saldo.";
  const { data: r, error } = await sb.rpc("code_check", {
    p_slug: slug,
    p_code: c,
    p_total: total,
  });
  if (error || !r) return "Ese código no existe. Revisalo, por favor.";
  const x = r as {
    code: string;
    amount: number;
    label: string;
    kind: "cupon" | "giftcard";
    balance?: number;
  };
  return {
    ...x,
    amount: Number(x.amount),
    balance: Number(g.balance),
    svc: g.kind === "servicio" ? g.svc : undefined,
  };
}

type Props = {
  slug: string;
  name: string;
  logo?: string;
  currency: string;
  depositPct: number;
  address: string;
  transfer: boolean;
  mp: boolean;
  policy: string;
  gift?: boolean;
  coupons?: boolean;
  recs: Rec[];
  tz: string;
  booking: BookingConfig;
  bookingOn: boolean;
  whatsapp?: string;
};
type Mode = "sena" | "total";
type Pay = "transfer" | "mp";

const ERRORS: Record<string, string> = {
  TURNO_OCUPADO: "Uno de los horarios se acaba de ocupar. Volvé al carrito y elegí otro.",
  LIMITE_TURNOS: "Por este mes no quedan turnos online. Escribinos por WhatsApp y te ayudamos.",
  PROFESIONAL_NO_DISPONIBLE: "La persona que elegiste ya no hace ese servicio. Volvé al carrito y elegí otra.",
  TURNO_NO_DISPONIBLE: "Uno de los horarios ya no está disponible. Volvé al carrito y elegí otro.",
  PRODUCTO_NO_DISPONIBLE: "Un servicio del carrito ya no está disponible.",
  SIN_STOCK: "No queda stock de un producto del carrito.",
  FALTAN_DATOS: "Completá nombre, apellido, email y teléfono.",
  MEDIO_DE_PAGO_DESACTIVADO: "Ese medio de pago no está disponible. Elegí otro.",
  TELEFONO_INVALIDO: "Revisá tu teléfono: tiene que tener código de área y número (ej. 11 2345 6789).",
  DEMASIADAS_RESERVAS: "Ya tenés reservas esperando el pago con este teléfono. Completá esas o escribinos por WhatsApp.",
  MUCHAS_RESERVAS: "Estamos recibiendo muchas reservas en este momento. Probá de nuevo en unos minutos.",
};

/** Checkout igual al de Luciana: Tus datos → Pago → Confirmación. */
export function Checkout(props: Props) {
  const { slug, currency, depositPct, address, transfer, mp, policy } = props;
  const router = useRouter();
  const { lines, ready, clear, tz } = useCart();
  const [step, setStep] = useState<1 | 2>(1);
  const [data, setData] = useState({ n: "", a: "", em: "", te: "", nota: "" });
  const [mode, setMode] = useState<Mode | null>(null);
  const [pay, setPay] = useState<Pay | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [codeIn, setCodeIn] = useState("");
  const [code, setCode] = useState<Code | null>(null);
  const [codeErr, setCodeErr] = useState<string | null>(null);
  const [gcIn, setGcIn] = useState("");
  const [gcErr, setGcErr] = useState<string | null>(null);
  const [gcOpen, setGcOpen] = useState(false);
  const [cpOpen, setCpOpen] = useState(false);

  // Lo que el cliente ya completó se guarda en el navegador: si vuelve atrás o entra de nuevo, sigue donde estaba.
  const coKey = `mats-co-${slug}`;
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const sv = JSON.parse(localStorage.getItem(coKey) ?? "null") as {
          data?: typeof data;
          mode?: Mode | null;
          pay?: Pay | null;
          codeIn?: string;
          code?: Code | null;
          at?: number;
        } | null;
        if (sv && Date.now() - (sv.at ?? 0) < 7 * 864e5) {
          if (sv.data) setData((d) => ({ ...d, ...sv.data }));
          if (sv.mode) setMode(sv.mode);
          if (sv.pay) setPay(sv.pay);
          if (sv.codeIn) setCodeIn(sv.codeIn);
          if (sv.code && sv.code.kind === "cupon") setCode(sv.code);
          if (location.hash === "#pago" && sv.data?.n) setStep(2);
        }
      } catch {}
      setRestored(true);
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!restored) return;
    try {
      localStorage.setItem(
        coKey,
        JSON.stringify({
          data,
          mode,
          pay,
          codeIn,
          code: code?.kind === "cupon" ? code : null,
          at: Date.now(),
        }),
      );
    } catch {}
  }, [restored, coKey, data, mode, pay, codeIn, code]);
  // Botón «atrás» del celular: del pago vuelve a «Tus datos», sin salir de la compra.
  useEffect(() => {
    const onPop = () => {
      if (location.hash !== "#pago") setStep(1);
      else setStep(2);
    };
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);

  // Gift card que viene del link «Reservar mi turno»: queda cargada sola.
  useEffect(() => {
    if (!ready || !props.gift) return;
    let saved = "";
    try {
      saved = localStorage.getItem(gcKey(slug)) ?? "";
    } catch {}
    if (!saved) return;
    const t = lines.reduce((a, l) => a + l.price * l.q, 0);
    lookGift(slug, saved, t).then((r) => {
      if (typeof r === "string") {
        try {
          localStorage.removeItem(gcKey(slug));
        } catch {}
        return;
      }
      setCode(r);
      setGcOpen(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (!ready) return null;

  const $ = (n: number) => formatPrice(n, currency);
  const total = lines.reduce((a, l) => a + l.price * l.q, 0);
  const due = (m: Mode) => lines.reduce((a, l) => a + (l.kind === "service" && m === "sena" ? deposit(l.price, l.depositPct ?? depositPct) : l.price * l.q), 0);
  const services = lines.filter((l) => l.kind === "service").length;
  const canSena = services > 0 && depositPct > 0;
  const effMode: Mode | null = canSena ? mode : "total";
  const credit = code ? Math.min(code.amount, total) : 0;
  const payNow = (m: Mode) => Math.max(0, due(m) - Math.min(credit, due(m)));
  const free = credit > 0 && credit >= total;

  async function checkCode() {
    setCodeErr(null);
    const { data: r, error: e } = await createClient().rpc("code_check", {
      p_slug: slug,
      p_code: codeIn,
      p_total: total,
    });
    if (e) {
      setCode(null);
      return setCodeErr(e.message.includes("VENCIDO") ? "Ese código ya no está vigente." : "Código no válido.");
    }
    const x = r as Code;
    setCode({ ...x, amount: Number(x.amount) });
  }

  async function applyGift() {
    setGcErr(null);
    const r = await lookGift(slug, gcIn, total);
    if (typeof r === "string") return setGcErr(r);
    setCode(r);
  }

  function quitCode() {
    setCode(null);
    try {
      localStorage.removeItem(gcKey(slug));
    } catch {}
  }

  function next1() {
    const g = (k: keyof typeof data) => data[k].trim();
    if (!g("n") || !g("a") || !g("te") || !/\S+@\S+\.\S+/.test(g("em"))) return setError("Completá nombre, apellido, email válido y teléfono.");
    if (g("te").replace(/\D/g, "").length < 8) return setError("Revisá el teléfono: poné el número completo con característica.");
    setError(null);
    setStep(2);
    if (location.hash !== "#pago") history.pushState(null, "", "#pago");
    scrollTo({ top: 0 });
  }

  async function place() {
    const md: Mode | null = free ? "total" : effMode;
    const py: Pay | null = free ? (transfer ? "transfer" : "mp") : pay;
    if (!md || !py) return;
    setSending(true);
    setError(null);
    const { data: res, error: err } = await createClient().rpc("place_order", {
      p_slug: slug,
      p_pay: py,
      p_mode: md,
      p_customer: {
        n: data.n.trim(),
        a: data.a.trim(),
        em: data.em.trim(),
        te: data.te.trim(),
        nota: data.nota.trim(),
      },
      p_items: lines.map((l) => (l.kind === "service" ? { id: l.id, s: l.s, ...(l.pick ? { st: l.staff ?? null, any: l.pick === "any" } : {}) } : { id: l.id, q: l.q })),
    });
    setSending(false);
    if (err) {
      const code = Object.keys(ERRORS).find((k) => err.message.includes(k));
      return setError(code ? ERRORS[code] : "No pudimos confirmar la reserva. Probá de nuevo.");
    }
    const token = (res as { token: string }).token;
    if (code)
      await createClient().rpc("order_apply_code", {
        p_token: token,
        p_code: code.code,
      });
    try {
      localStorage.removeItem(gcKey(slug));
    } catch {}
    clear();
    try {
      // Quedan solo sus datos (para sumar algo más o volver otro día sin escribir todo de nuevo).
      localStorage.setItem(coKey, JSON.stringify({ data, at: Date.now() }));
    } catch {}
    router.push(`/pedido/${token}`);
  }

  // Volver: del pago a tus datos; de tus datos al carrito (nunca al inicio de la web).
  function goBack() {
    if (step === 2) {
      if (location.hash === "#pago") history.back();
      else setStep(1);
      return;
    }
    router.push(`/${slug}/carrito`);
  }

  const header = (
    <div className="space-y-6 pt-3">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <button onClick={goBack} aria-label="Volver" className="justify-self-start p-1">
          <IconBack size={30} />
        </button>
        {props.logo ? <BrandLogo src={props.logo} alt={props.name} className="h-[68px] w-auto max-w-[48vw] sm:max-w-60" /> : <span className="font-display text-center text-2xl">{props.name}</span>}
        <span className="muted flex items-center gap-1.5 justify-self-end text-[11px] leading-tight">
          <IconLock size={18} className="shrink-0" />
          <span className="whitespace-nowrap">
            Compra
            <br />
            100% segura
          </span>
        </span>
      </div>
      <Stepper step={step} />
    </div>
  );

  if (!lines.length)
    return (
      <section className="space-y-6">
        {header}
        <p className="muted">Tu carrito está vacío.</p>
        <Link href={`/${slug}`} className="btn btn-outline">
          Ver servicios
        </Link>
      </section>
    );

  const summary = (
    <section className="card space-y-2.5 !rounded-xl px-3 py-2.5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-3 font-head text-[15px] font-semibold">
          <IconCal className="muted" /> Resumen de tu reserva
        </h2>
        <span className="muted text-sm">
          {[services && `${services} ${services === 1 ? "turno" : "turnos"}`, lines.length - services && `${lines.length - services} ${lines.length - services === 1 ? "producto" : "productos"}`]
            .filter(Boolean)
            .join(" + ")}
        </span>
      </div>
      <ul className="space-y-2">
        {lines.map((l, n) => (
          <LineItem key={l.k} line={l} n={n} tz={tz} label={lines.slice(0, n + 1).filter((x) => x.kind === "service").length} />
        ))}
      </ul>
      <div className="flex items-center justify-between border-t border-[var(--hair)] pt-3 text-sm">
        <span className="flex items-center gap-2">
          <IconTag size={18} /> Total del servicio
        </span>
        <b>{$(total)}</b>
      </div>
      {credit > 0 && (
        <div className="flex items-center justify-between text-sm text-emerald-300">
          <span>{code?.kind === "giftcard" ? `🎁 Gift card (${gcFmt(code.code)})` : `🎟️ ${code?.label} (${code?.code})`}</span>
          <b>-{$(credit)}</b>
        </div>
      )}
      {step === 2 && effMode && (
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">Resto a abonar en el local</span>
          <b>{$(Math.max(0, total - credit - payNow(effMode)))}</b>
        </div>
      )}
      <div className="tot">
        <b>{step === 2 && effMode ? "A pagar ahora" : "Total"}</b>
        <b>{$(step === 2 && effMode ? payNow(effMode) : total - credit)}</b>
      </div>
    </section>
  );

  const field = (k: keyof typeof data, label: string, icon: React.ReactNode, type = "text", auto = "on") => (
    <label className="field">
      <span className="muted">{icon}</span>
      <input type={type} autoComplete={auto} placeholder={label} aria-label={label} value={data[k]} onChange={(e) => setData({ ...data, [k]: e.target.value })} />
    </label>
  );

  return (
    <section className="space-y-5">
      {header}

      {step === 1 && (
        <>
          <div>
            <h1 className="title-grad text-[30px] leading-tight">{services < lines.length ? "Finalizar compra" : "Finalizar reserva"}</h1>
            <p>{services < lines.length ? (services ? "Completá tus datos para tu compra y tu turno." : "Completá tus datos para tu compra.") : "Completá tus datos para reservar tu turno."}</p>
          </div>
          <section className="card space-y-2.5 !rounded-xl px-3 py-2.5">
            <h2 className="flex items-center gap-3 font-head text-[15px] font-semibold">
              <IconUser className="muted" /> Tus datos
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {field("n", "Nombre *", <IconUser size={20} />, "text", "given-name")}
              {field("a", "Apellido *", <IconUser size={20} />, "text", "family-name")}
              {field("em", "Email *", <IconMail size={20} />, "email", "email")}
              {field("te", "Teléfono / WhatsApp *", <IconPhone size={20} />, "tel", "tel")}
            </div>
            <h3 className="font-head flex items-center gap-3 pt-1 text-[15px] font-semibold">
              <IconDoc size={20} className="muted" /> Comentario (opcional)
            </h3>
            <label className="field">
              <input placeholder="Ej: es mi primera vez, tengo alergia a…" value={data.nota} onChange={(e) => setData({ ...data, nota: e.target.value })} />
            </label>
          </section>
          {address && (
            <div className="flex items-center gap-3 rounded-xl bg-[var(--s2)] px-3.5 py-3 text-[14.5px]">
              <IconPin className="brand shrink-0" />
              <span>
                <b>Dónde te atendemos</b>
                <br />
                {address}
              </span>
            </div>
          )}
          {summary}
          {error && <p className="text-sm text-red-400">{error}</p>}
          <div className="co-dock">
            <button className="btn btn-primary" onClick={next1}>
              Continuar al pago <IconArrow />
            </button>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          {props.gift && (!code || code.kind === "giftcard") && (
            <details className="card !rounded-xl px-3 py-2.5" open={gcOpen || Boolean(code)} onToggle={(e) => setGcOpen((e.target as HTMLDetailsElement).open)}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                <span className="font-head text-[15px] font-semibold">🎁 ¿Tenés una gift card?</span>
                <span className="muted text-[13px]">{code ? "✓ Aplicada" : "Usar código"}</span>
              </summary>
              <div className="mt-2 space-y-2">
                {code ? (
                  <div className="flex items-center gap-3 rounded-xl border border-[var(--gold-line)] bg-[var(--s1)] px-3 py-2.5">
                    <span className="text-xl">🎁</span>
                    <span className="min-w-0 flex-1">
                      <b className="block font-mono tracking-wider text-[var(--pk)]">{gcFmt(code.code)}</b>
                      <small className="muted block text-[12.5px]">
                        {code.svc
                          ? `Regalo: ${code.svc}`
                          : `Saldo ${$(code.balance ?? credit)} · se usan ${$(credit)}${(code.balance ?? 0) - credit > 0 ? ` · te quedan ${$((code.balance ?? 0) - credit)}` : ""}`}
                      </small>
                    </span>
                    <button type="button" className="btn btn-outline !min-h-9 !w-auto !px-3 text-[13px]" onClick={quitCode}>
                      Quitar
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="muted text-[13px]">Escribí el código que figura en tu gift card y se descuenta del pago.</p>
                    <div className="flex gap-2">
                      <label className="field flex-1">
                        <IconTag size={20} className="muted" />
                        <input
                          placeholder="Ej: LM-7K2P-Q9XD"
                          autoCapitalize="characters"
                          autoComplete="off"
                          value={gcIn}
                          maxLength={16}
                          onChange={(e) => setGcIn(e.target.value.toUpperCase())}
                          onKeyDown={(e) => e.key === "Enter" && applyGift()}
                        />
                      </label>
                      <button type="button" onClick={applyGift} className="btn btn-primary !w-auto px-4">
                        Aplicar
                      </button>
                    </div>
                    {gcErr && <p className="text-sm text-red-400">{gcErr}</p>}
                  </>
                )}
              </div>
            </details>
          )}
          {props.coupons && (!code || code.kind === "cupon") && (
            <details className="card !rounded-xl px-3 py-2.5" open={cpOpen || Boolean(code)} onToggle={(e) => setCpOpen((e.target as HTMLDetailsElement).open)}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                <span className="font-head text-[15px] font-semibold">🏷️ ¿Tenés un cupón?</span>
                <span className="muted text-[13px]">{code ? "✓ Aplicado" : "Usar código"}</span>
              </summary>
              <div className="mt-2 space-y-2">
                {code ? (
                  <div className="flex items-center gap-3 rounded-xl border border-[var(--gold-line)] bg-[var(--s1)] px-3 py-2.5">
                    <span className="text-xl">🏷️</span>
                    <span className="min-w-0 flex-1">
                      <b className="block font-mono tracking-wider text-[var(--pk)]">{code.code}</b>
                      <small className="muted block text-[12.5px]">
                        {code.label ? `${code.label} · ` : ""}Descuento de {$(credit)}
                      </small>
                    </span>
                    <button type="button" className="btn btn-outline !min-h-9 !w-auto !px-3 text-[13px]" onClick={quitCode}>
                      Quitar
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="muted text-[13px]">Escribí el código de tu cupón y se descuenta del pago.</p>
                    <div className="flex gap-2">
                      <label className="field flex-1">
                        <IconTag size={20} className="muted" />
                        <input
                          placeholder="Ej: BIENVENIDA10"
                          autoCapitalize="characters"
                          autoComplete="off"
                          value={codeIn}
                          maxLength={20}
                          onChange={(e) => setCodeIn(e.target.value.toUpperCase())}
                          onKeyDown={(e) => e.key === "Enter" && codeIn.trim() && checkCode()}
                        />
                      </label>
                      <button type="button" disabled={!codeIn.trim()} onClick={checkCode} className="btn btn-primary !w-auto px-4">
                        Aplicar
                      </button>
                    </div>
                    {codeErr && <p className="text-sm text-red-400">{codeErr}</p>}
                  </>
                )}
              </div>
            </details>
          )}
          {free && (
            <div className="card flex items-center gap-3 !rounded-xl border-emerald-400/40 px-3.5 py-3">
              <span className="text-2xl">🎉</span>
              <span>
                <b className="block">¡Tu gift card cubre todo!</b>
                <small className="muted text-[13px]">No tenés que pagar nada. Confirmá y tu turno queda reservado.</small>
              </span>
            </div>
          )}
          {!free && canSena && (
            <>
              <div>
                <h1 className="title-grad text-[30px] leading-tight">¿Cuánto querés pagar ahora?</h1>
                <p>Para guardar tu turno elegí una opción.</p>
              </div>
              <div className="space-y-3">
                <AmountOption
                  on={mode === "sena"}
                  onClick={() => setMode("sena")}
                  color="#bfc3c9"
                  icon={<IconCoins />}
                  title={`Seña del ${depositPct}%`}
                  sub={`Asegurás tu turno. El resto (${$(Math.max(0, total - credit - payNow("sena")))}) lo abonás en el local.`}
                  chip="PAGÁS UNA PARTE HOY"
                  pct={depositPct}
                  amount={$(payNow("sena"))}
                />
                <AmountOption
                  on={mode === "total"}
                  onClick={() => setMode("total")}
                  color="var(--pk)"
                  icon={<IconCard />}
                  title="Pago total"
                  sub="Dejás tu servicio 100% pago."
                  chip="PAGÁS TODO HOY"
                  pct={100}
                  amount={$(payNow("total"))}
                />
              </div>
            </>
          )}

          {!free && effMode && (
            <>
              <div>
                <h2 className="title-grad text-[30px] leading-tight">Elegí tu medio de pago</h2>
                <p>Seleccioná cómo vas a pagar {effMode === "sena" ? "la seña" : "el total"}.</p>
              </div>
              {mp && (
                <button
                  onClick={() => setPay("mp")}
                  className={`mpx relative w-full space-y-3 rounded-[22px] border-[1.5px] p-3.5 text-left ${pay === "mp" ? "on border-[var(--pk)]" : "border-[color-mix(in_srgb,var(--pk)_55%,transparent)]"}`}
                >
                  <span className="absolute left-3 top-3 z-[1]">
                    <Radio on={pay === "mp"} color="var(--pk)" />
                  </span>
                  <div className="flex items-center gap-3 pl-[30px]">
                    <img src="/pay/mp-logo.webp" width={420} height={124} alt="Mercado Pago" className="block h-[clamp(34px,11vw,52px)] w-auto flex-none" />
                    <span className="h-8 w-px flex-none bg-[var(--line)]" />
                    <span className="ml-auto flex items-center gap-2 whitespace-nowrap rounded-full border-[1.5px] border-[var(--pk)] py-1.5 pl-2.5 pr-3.5 font-head text-[clamp(11px,3vw,13px)] font-semibold leading-tight text-[var(--ink)]">
                      <MpShield size={26} />
                      <span>
                        Pago 100%
                        <br />
                        seguro
                      </span>
                    </span>
                  </div>
                  {pay === "mp" ? (
                    <>
                      <h3 className="font-head text-[clamp(19px,5.4vw,26px)] font-bold leading-[1.45] text-[var(--ink)]">
                        Pagá de forma rápida y segura con <em className="metal-chip inline-block rounded-full px-3.5 not-italic">Mercado Pago</em>
                      </h3>
                      <div className="flex items-center gap-3 text-[clamp(14px,3.9vw,17px)] leading-snug text-[var(--ink)]">
                        <span className="mpq">
                          <MpWallet />
                        </span>
                        <span>Usá tus tarjetas guardadas o el dinero disponible en tu cuenta.</span>
                      </div>
                      <div className="flex items-center gap-3 text-[clamp(14px,3.9vw,17px)] leading-snug text-[var(--ink)]">
                        <span className="mpq">
                          <MpShield />
                        </span>
                        <span>Comprá con la tranquilidad y protección que te da Mercado Pago.</span>
                      </div>
                      <div className="mpd flex items-center gap-2.5">
                        <i />
                        <b className="whitespace-nowrap rounded-full border-[1.5px] border-[color-mix(in_srgb,var(--pk)_60%,transparent)] bg-white/5 px-3.5 py-1 font-head text-[clamp(12px,3.4vw,14px)] font-semibold">
                          Medios de pago disponibles
                        </b>
                        <i />
                      </div>
                    </>
                  ) : (
                    <span className="block font-head text-[15px] font-semibold text-[var(--ink)]">Pagá de forma rápida y segura.</span>
                  )}
                  <img
                    src="/pay/mp-medios.webp"
                    width={900}
                    height={117}
                    alt="Medios de pago: Visa, Mastercard, American Express, Naranja X, Cabal, Diners Club y Mercado Pago"
                    className="block h-auto w-full"
                  />
                  {pay === "mp" && (
                    <div className="flex items-center gap-3 rounded-2xl border border-white/20 bg-white/[.07] px-3.5 py-3">
                      <img src="/pay/mp-manos.webp" width={120} height={92} alt="" className="h-auto w-[clamp(46px,14vw,64px)] flex-none" />
                      <i className="w-px flex-none self-stretch bg-[var(--line)]" />
                      <span>
                        <b className="mb-0.5 block font-head text-[clamp(15px,4.2vw,18px)] font-semibold leading-tight text-[var(--ink)]">Te llevaremos a Mercado Pago</b>
                        <span className="muted text-[clamp(13px,3.6vw,15px)] leading-snug">Al confirmar el pedido vas a poder elegir cómo querés pagar.</span>
                      </span>
                    </div>
                  )}
                </button>
              )}
              {transfer && (
                <button onClick={() => setPay("transfer")} className={`card-soft flex w-full items-center gap-4 p-4 text-left ${pay === "transfer" ? "glow !border-2 !border-[var(--brand)]" : ""}`}>
                  <Radio on={pay === "transfer"} color="var(--pk)" />
                  <IconBank size={30} className="muted" />
                  <span>
                    <b className="block text-lg">Transferencia bancaria</b>
                    <span className="muted text-sm">Pagá por transferencia bancaria.</span>
                  </span>
                </button>
              )}
            </>
          )}

          {props.recs.length > 0 && <Recs slug={slug} tz={props.tz} config={props.booking} currency={currency} recs={props.recs} whatsapp={props.whatsapp} booking={props.bookingOn} />}

          {summary}

          <section className="card space-y-2 !rounded-xl px-3 py-2.5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-3 font-head text-[15px] font-semibold">
                <IconDoc className="muted" /> Política de turnos
              </h2>
              <span className="muted text-sm">Leé antes de pagar</span>
            </div>
            {policy
              .split("\n")
              .filter(Boolean)
              .map((l) => (
                <p key={l} className="text-sm">
                  · {l}
                </p>
              ))}
          </section>

          {error && <p className="text-sm text-red-400">{error}</p>}
          <div className="co-dock">
          <button className="btn btn-primary" disabled={(!free && (!effMode || !pay)) || sending} onClick={place}>
            {free
              ? sending
                ? "Confirmando…"
                : "Confirmar reserva"
              : !effMode
                ? "Elegí cómo querés pagar"
                : !pay
                  ? "Elegí el medio de pago"
                  : sending
                    ? "Confirmando…"
                    : `Confirmar reserva · ${$(payNow(effMode))}`}
            <IconArrow />
          </button>
          </div>
        </>
      )}
    </section>
  );
}

function Stepper({ step }: { step: 1 | 2 }) {
  const items = [
    { label: "Tus datos", icon: <IconCart size={20} /> },
    { label: "Pago", icon: <IconCard size={20} /> },
    { label: "Confirmación", icon: <IconCheck size={20} /> },
  ];
  return (
    <ol className="flex items-start justify-between">
      {items.map((it, i) => {
        const done = i + 1 < step;
        const on = i + 1 === step;
        return (
          <li key={it.label} className="flex flex-1 flex-col items-center gap-2 text-sm">
            <div className="flex w-full items-center">
              <span className={`h-px flex-1 ${i ? (on || done ? "bg-[var(--pk)]" : "bg-[var(--hair2)]") : ""}`} />
              <span
                className={`grid h-11 w-11 place-items-center rounded-full border ${done ? "border-[var(--pk)] bg-[var(--pk)] text-[#0b0b0c]" : on ? "border-[var(--pk)] bg-[var(--s1)] text-[var(--pk)]" : "border-[var(--hair2)] bg-[var(--s1)] text-[var(--soft)]"}`}
              >
                {done ? <IconCheck size={20} /> : it.icon}
              </span>
              <span className={`h-px flex-1 ${i < 2 ? (done ? "bg-[var(--pk)]" : "bg-[var(--hair2)]") : ""}`} />
            </div>
            <span className={`text-[13px] ${on || done ? "font-semibold" : "muted"}`}>{it.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Radio({ on, color }: { on: boolean; color: string }) {
  return (
    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border" style={{ borderColor: on ? color : "rgba(255,255,255,.25)" }}>
      {on && <i className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />}
    </span>
  );
}

function AmountOption(p: { on: boolean; onClick: () => void; color: string; icon: React.ReactNode; title: string; sub: string; chip: string; pct: number; amount: string }) {
  return (
    <button
      onClick={p.onClick}
      aria-pressed={p.on}
      className="relative flex w-full items-start gap-3 overflow-hidden rounded-xl border bg-[var(--s1)] px-4 py-3 text-left transition"
      style={{
        borderColor: p.on ? p.color : "var(--hair)",
        background: p.on ? "var(--s2)" : undefined,
      }}
    >
      <i className="absolute inset-y-3 left-0 w-[2px] rounded-full" style={{ background: p.color }} />
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-[var(--hair)]" style={{ color: p.color }}>
        {p.icon}
      </span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex items-start justify-between gap-2">
          <b className="text-[17px] font-semibold leading-tight">{p.title}</b>
          <b className="font-head text-[19px] font-semibold leading-tight tabular-nums" style={{ color: p.color }}>
            {p.amount}
          </b>
        </span>
        <span className="muted block text-[13.5px] leading-snug">{p.sub}</span>
        <span className="flex items-center gap-2.5 pt-0.5">
          <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-[.14em]" style={{ color: p.color }}>
            {p.chip}
          </span>
          <span className="block h-[3px] flex-1 overflow-hidden rounded-full bg-[var(--s3)]">
            <i className="block h-full rounded-full" style={{ width: `${p.pct}%`, background: p.color }} />
          </span>
        </span>
      </span>
      <Radio on={p.on} color={p.color} />
    </button>
  );
}

function MpWallet({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17a1 1 0 0 1 1 1v2" />
      <path d="M4 7.5V17a2 2 0 0 0 2 2h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H6.5A2.5 2.5 0 0 1 4 7.5z" />
      <circle cx="15.5" cy="13.5" r="1" />
    </svg>
  );
}

function MpShield({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none">
      <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}
