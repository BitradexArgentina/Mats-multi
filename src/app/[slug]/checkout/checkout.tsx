"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "@/components/cart";
import {
  IconArrow,
  IconBack,
  IconBank,
  IconCal,
  IconCard,
  IconCart,
  IconCheck,
  IconCoins,
  IconDoc,
  IconLock,
  IconMail,
  IconPhone,
  IconPin,
  IconTag,
  IconUser,
} from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { deposit, whenLabel } from "@/lib/slots";
import { createClient } from "@/lib/supabase/client";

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
};
type Mode = "sena" | "total";
type Pay = "transfer" | "mp";

const ERRORS: Record<string, string> = {
  TURNO_OCUPADO: "Uno de los horarios se acaba de ocupar. Volvé al carrito y elegí otro.",
  TURNO_NO_DISPONIBLE: "Uno de los horarios ya no está disponible. Volvé al carrito y elegí otro.",
  PRODUCTO_NO_DISPONIBLE: "Un servicio del carrito ya no está disponible.",
  SIN_STOCK: "No queda stock de un producto del carrito.",
  FALTAN_DATOS: "Completá nombre, apellido, email y teléfono.",
  MEDIO_DE_PAGO_DESACTIVADO: "Ese medio de pago no está disponible. Elegí otro.",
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

  if (!ready) return null;

  const $ = (n: number) => formatPrice(n, currency);
  const total = lines.reduce((a, l) => a + l.price * l.q, 0);
  const due = (m: Mode) =>
    lines.reduce((a, l) => a + (l.kind === "service" && m === "sena" ? deposit(l.price, l.depositPct ?? depositPct) : l.price * l.q), 0);
  const services = lines.filter((l) => l.kind === "service").length;
  const canSena = services > 0 && depositPct > 0;
  const effMode: Mode | null = canSena ? mode : "total";

  function next1() {
    const g = (k: keyof typeof data) => data[k].trim();
    if (!g("n") || !g("a") || !g("te") || !/\S+@\S+\.\S+/.test(g("em"))) return setError("Completá nombre, apellido, email válido y teléfono.");
    if (g("te").replace(/\D/g, "").length < 8) return setError("Revisá el teléfono: poné el número completo con característica.");
    setError(null);
    setStep(2);
    scrollTo({ top: 0 });
  }

  async function place() {
    if (!effMode || !pay) return;
    setSending(true);
    setError(null);
    const { data: res, error: err } = await createClient().rpc("place_order", {
      p_slug: slug,
      p_pay: pay,
      p_mode: effMode,
      p_customer: { n: data.n.trim(), a: data.a.trim(), em: data.em.trim(), te: data.te.trim(), nota: data.nota.trim() },
      p_items: lines.map((l) => (l.kind === "service" ? { id: l.id, s: l.s } : { id: l.id, q: l.q })),
    });
    setSending(false);
    if (err) {
      const code = Object.keys(ERRORS).find((k) => err.message.includes(k));
      return setError(code ? ERRORS[code] : "No pudimos confirmar la reserva. Probá de nuevo.");
    }
    clear();
    router.push(`/pedido/${(res as { token: string }).token}`);
  }

  const header = (
    <div className="space-y-6 pt-3">
      <div className="flex items-center justify-between gap-3">
        <button onClick={() => (step === 2 ? setStep(1) : router.back())} aria-label="Volver" className="p-1">
          <IconBack size={30} />
        </button>
        {props.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={props.logo} alt={props.name} className="h-12 max-w-44 object-contain" />
        ) : (
          <span className="font-display text-2xl">{props.name}</span>
        )}
        <span className="muted flex items-center gap-2 text-xs leading-tight">
          <IconLock size={22} />
          Compra
          <br />
          100% segura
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
    <section className="card space-y-2.5 !rounded-2xl px-3 py-2.5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-3 font-head text-[15px] font-semibold">
          <IconCal className="muted" /> Resumen de tu reserva
        </h2>
        <span className="muted text-sm">
          {services > 0 ? `${services} ${services === 1 ? "turno" : "turnos"}` : `${lines.length} productos`}
        </span>
      </div>
      {lines.map((l) => (
        <div key={l.k} className="flex items-center gap-3 border-t border-white/10 pt-3">
          {l.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={l.image} alt="" className="h-[52px] w-[52px] shrink-0 rounded-xl object-cover" />
          ) : (
            <span className="ph-soft font-display grid h-[52px] w-[52px] shrink-0 rounded-xl shrink-0 place-items-center text-xl text-[#6d1fa8]">{l.name.charAt(0)}</span>
          )}
          <div className="min-w-0 flex-1">
            <b className="font-head block text-[13px] font-semibold leading-tight text-[var(--pk-l)]">{l.name}</b>
            <span className="text-[13px] text-white/90">{l.s ? whenLabel(l.s, l.duration ?? 60, tz) : `Cantidad: ${l.q}`}</span>
          </div>
          <b>{$(l.price * l.q)}</b>
        </div>
      ))}
      <div className="flex items-center justify-between border-t border-white/10 pt-3 text-sm">
        <span className="flex items-center gap-2">
          <IconTag size={18} /> Total del servicio
        </span>
        <b>{$(total)}</b>
      </div>
      {step === 2 && effMode && (
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">Resto a abonar en el local</span>
          <b>{$(total - due(effMode))}</b>
        </div>
      )}
      <div className="tot">
        <b>{step === 2 && effMode ? "A pagar ahora" : "Total"}</b>
        <b>{$(step === 2 && effMode ? due(effMode) : total)}</b>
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
            <h1 className="font-head text-[26px] font-bold leading-tight tracking-[-.01em]">Finalizar reserva</h1>
            <p>Completá tus datos para reservar tu turno.</p>
          </div>
          <section className="card space-y-2.5 !rounded-2xl px-3 py-2.5">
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
            <div className="flex items-center gap-3 rounded-[14px] bg-[color-mix(in_srgb,var(--pk)_15%,transparent)] px-3.5 py-3 text-[14.5px]">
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
          <button className="btn btn-primary" onClick={next1}>
            Continuar al pago <IconArrow />
          </button>
        </>
      )}

      {step === 2 && (
        <>
          {canSena && (
            <>
              <div>
                <h1 className="font-head text-[26px] font-bold leading-tight tracking-[-.01em]">¿Cuánto querés pagar ahora?</h1>
                <p>Para guardar tu turno elegí una opción.</p>
              </div>
              <div className="space-y-3">
                <AmountOption
                  on={mode === "sena"}
                  onClick={() => setMode("sena")}
                  color="var(--brand)"
                  icon={<IconCoins />}
                  title={`Seña del ${depositPct}%`}
                  sub={`Asegurás tu turno. El resto (${$(total - due("sena"))}) lo abonás en el local.`}
                  chip="PAGÁS UNA PARTE HOY"
                  pct={depositPct}
                  amount={$(due("sena"))}
                />
                <AmountOption
                  on={mode === "total"}
                  onClick={() => setMode("total")}
                  color="#2dd4a4"
                  icon={<IconCard />}
                  title="Pago total"
                  sub="Dejás tu servicio 100% pago."
                  chip="PAGÁS TODO HOY"
                  pct={100}
                  amount={$(total)}
                />
              </div>
            </>
          )}

          {effMode && (
            <>
              <div>
                <h2 className="font-head text-[26px] font-bold leading-tight tracking-[-.01em]">Elegí tu medio de pago</h2>
                <p>Seleccioná cómo vas a pagar {effMode === "sena" ? "la seña" : "el total"}.</p>
              </div>
              {mp && (
                <button onClick={() => setPay("mp")} className={`card w-full space-y-3 p-4 text-left ${pay === "mp" ? "glow !border-2 !border-[var(--brand)]" : ""}`}>
                  <div className="flex items-center gap-3">
                    <Radio on={pay === "mp"} />
                    <span className="rounded-lg bg-[#00b1ea] px-3 py-1 font-head text-[15px] font-semibold text-white">mercado pago</span>
                    <span className="muted ml-auto flex items-center gap-1 text-xs">
                      <IconLock size={16} /> Pago 100% seguro
                    </span>
                  </div>
                  <p className="font-semibold">Pagá de forma rápida y segura.</p>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-extrabold">
                    {["VISA", "Mastercard", "AMEX", "Naranja X", "Cabal", "Diners", "Dinero en cuenta"].map((b) => (
                      <span key={b} className="rounded-md bg-white px-2 py-1 text-neutral-800">
                        {b}
                      </span>
                    ))}
                  </div>
                </button>
              )}
              {transfer && (
                <button
                  onClick={() => setPay("transfer")}
                  className={`card-soft flex w-full items-center gap-4 p-4 text-left ${pay === "transfer" ? "glow !border-2 !border-[var(--brand)]" : ""}`}
                >
                  <Radio on={pay === "transfer"} />
                  <IconBank size={30} className="muted" />
                  <span>
                    <b className="block text-lg">Transferencia bancaria</b>
                    <span className="muted text-sm">Pagá por transferencia bancaria.</span>
                  </span>
                </button>
              )}
            </>
          )}

          {summary}

          <section className="card space-y-2 !rounded-2xl px-3 py-2.5">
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
          <button className="btn btn-primary" disabled={!effMode || !pay || sending} onClick={place}>
            {!effMode ? "Elegí cómo querés pagar" : !pay ? "Elegí el medio de pago" : sending ? "Confirmando…" : `Confirmar reserva · ${$(due(effMode))}`}
            <IconArrow />
          </button>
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
              <span className={`h-0.5 flex-1 ${i ? (on || done ? "bg-[var(--pk)]" : "bg-white/20") : ""}`} />
              <span
                className={`grid h-12 w-12 place-items-center rounded-full border ${on || done ? "border-transparent bg-[linear-gradient(135deg,var(--pk),var(--pk-d))] shadow-[0_0_16px_color-mix(in_srgb,var(--pk)_55%,transparent)]" : "border-white/30 bg-white/5"}`}
              >
                {done ? <IconCheck size={20} /> : it.icon}
              </span>
              <span className={`h-0.5 flex-1 ${i < 2 ? (done ? "bg-[var(--pk)]" : "bg-white/20") : ""}`} />
            </div>
            <span className={on || done ? "font-bold" : "muted"}>{it.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Radio({ on }: { on: boolean }) {
  return (
    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${on ? "border-[var(--brand)]" : "border-white/50"}`}>
      {on && <i className="h-3 w-3 rounded-full bg-[var(--brand)]" />}
    </span>
  );
}

function AmountOption(p: {
  on: boolean;
  onClick: () => void;
  color: string;
  icon: React.ReactNode;
  title: string;
  sub: string;
  chip: string;
  pct: number;
  amount: string;
}) {
  return (
    <button
      onClick={p.onClick}
      className={`card flex w-full items-start gap-3 border-l-4 p-4 text-left ${p.on ? "glow" : ""}`}
      style={{ borderLeftColor: p.color, ...(p.on ? { borderColor: p.color } : {}) }}
    >
      <Radio on={p.on} />
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl" style={{ background: `color-mix(in srgb, ${p.color} 22%, transparent)`, color: p.color }}>
        {p.icon}
      </span>
      <span className="min-w-0 flex-1 space-y-1.5">
        <b className="block text-lg">{p.title}</b>
        <span className="muted block text-sm">{p.sub}</span>
        <span className="badge inline-flex items-center gap-1.5 text-[11px]" style={{ background: `color-mix(in srgb, ${p.color} 20%, transparent)`, color: p.color }}>
          <i className="h-2 w-2 rounded-full" style={{ background: p.color }} /> {p.chip}
        </span>
        <span className="block h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <i className="block h-full rounded-full" style={{ width: `${p.pct}%`, background: p.color }} />
        </span>
      </span>
      <b className="text-xl" style={{ color: p.color }}>
        {p.amount}
      </b>
    </button>
  );
}
