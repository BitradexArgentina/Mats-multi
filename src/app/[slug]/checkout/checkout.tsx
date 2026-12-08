"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "@/components/cart";
import { formatPrice } from "@/lib/format";
import { deposit, whenLabel } from "@/lib/slots";
import { createClient } from "@/lib/supabase/client";

type Props = { slug: string; currency: string; depositPct: number; address: string; transfer: boolean; mp: boolean };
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

/** Checkout en 3 pasos, igual al de Luciana: datos, cuánto pagar, cómo pagar. */
export function Checkout({ slug, currency, depositPct, address, transfer, mp }: Props) {
  const router = useRouter();
  const { lines, ready, clear, tz } = useCart();
  const [step, setStep] = useState(1);
  const [data, setData] = useState({ n: "", a: "", em: "", te: "", nota: "" });
  const [mode, setMode] = useState<Mode | null>(null);
  const [pay, setPay] = useState<Pay | null>(transfer && !mp ? "transfer" : !transfer && mp ? "mp" : null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  if (!ready) return null;
  if (!lines.length)
    return (
      <section className="space-y-3">
        <p className="opacity-70">Tu carrito está vacío.</p>
        <Link href={`/${slug}`} className="underline">
          Ver servicios
        </Link>
      </section>
    );

  const $ = (n: number) => formatPrice(n, currency);
  const total = lines.reduce((a, l) => a + l.price * l.q, 0);
  const due = (m: Mode) =>
    lines.reduce(
      (a, l) => a + (l.kind === "service" && m === "sena" ? deposit(l.price, l.depositPct ?? depositPct) : l.price * l.q),
      0,
    );
  const hasService = lines.some((l) => l.kind === "service");
  const canSena = hasService && depositPct > 0;

  function next1() {
    const g = (k: keyof typeof data) => data[k].trim();
    if (!g("n") || !g("a") || !g("te") || !/\S+@\S+\.\S+/.test(g("em"))) {
      setError("Completá nombre, apellido, email válido y teléfono.");
      return;
    }
    if (g("te").replace(/\D/g, "").length < 8) {
      setError("Revisá el teléfono: poné el número completo con característica.");
      return;
    }
    setError(null);
    if (!canSena) setMode("total");
    setStep(2);
  }

  async function place() {
    if (!mode || !pay) return;
    setSending(true);
    setError(null);
    const { data: res, error: err } = await createClient().rpc("place_order", {
      p_slug: slug,
      p_pay: pay,
      p_mode: mode,
      p_customer: { n: data.n.trim(), a: data.a.trim(), em: data.em.trim(), te: data.te.trim(), nota: data.nota.trim() },
      p_items: lines.map((l) => (l.kind === "service" ? { id: l.id, s: l.s } : { id: l.id, q: l.q })),
    });
    setSending(false);
    if (err) {
      const code = Object.keys(ERRORS).find((k) => err.message.includes(k));
      setError(code ? ERRORS[code] : "No pudimos confirmar la reserva. Probá de nuevo.");
      return;
    }
    const r = res as { token: string };
    clear();
    router.push(`/pedido/${r.token}`);
  }

  const summary = (
    <div className="space-y-2 rounded-xl border border-current/10 p-3 text-sm">
      {lines.map((l) => (
        <div key={l.k} className="flex justify-between gap-3">
          <span>
            {l.name}
            {l.s ? <span className="block opacity-60">{whenLabel(l.s, l.duration ?? 60, tz)}</span> : l.q > 1 ? ` x${l.q}` : ""}
          </span>
          <b>{$(l.price * l.q)}</b>
        </div>
      ))}
      <div className="flex justify-between border-t border-current/10 pt-2">
        <span>Total</span>
        <b>{$(total)}</b>
      </div>
      {mode && mode !== "total" && (
        <div className="flex justify-between font-semibold" style={{ color: "var(--brand)" }}>
          <span>Pagás ahora</span>
          <span>{$(due(mode))}</span>
        </div>
      )}
    </div>
  );

  const input = (k: keyof typeof data, label: string, type = "text", auto = "on") => (
    <input
      type={type}
      autoComplete={auto}
      placeholder={label}
      aria-label={label}
      value={data[k]}
      onChange={(e) => setData({ ...data, [k]: e.target.value })}
      className="w-full rounded-lg border border-current/15 bg-transparent p-3"
    />
  );

  const option = (on: boolean, onClick: () => void, title: string, sub: string, amount?: string) => (
    <button
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left ${on ? "border-2" : "border-current/15"}`}
      style={on ? { borderColor: "var(--brand)" } : undefined}
    >
      <span>
        <b className="block">{title}</b>
        <small className="opacity-70">{sub}</small>
      </span>
      {amount && <b>{amount}</b>}
    </button>
  );

  return (
    <section className="mx-auto max-w-xl space-y-5">
      <p className="text-sm opacity-60">Paso {step} de 3</p>

      {step === 1 && (
        <>
          <h1 className="text-2xl font-semibold">Finalizar reserva</h1>
          <div className="grid gap-3 sm:grid-cols-2">
            {input("n", "Nombre *", "text", "given-name")}
            {input("a", "Apellido *", "text", "family-name")}
            {input("em", "Email *", "email", "email")}
            {input("te", "Teléfono / WhatsApp *", "tel", "tel")}
          </div>
          {input("nota", "Comentario (opcional): es mi primera vez, tengo alergia a…")}
          {address && <p className="text-sm opacity-70">Dónde te atendemos: {address}</p>}
          {summary}
          <Primary onClick={next1}>Continuar al pago</Primary>
        </>
      )}

      {step === 2 && (
        <>
          <h1 className="text-2xl font-semibold">¿Cuánto querés pagar ahora?</h1>
          <div className="space-y-3">
            {canSena &&
              option(
                mode === "sena",
                () => setMode("sena"),
                `Seña del ${depositPct}%`,
                `Asegurás tu turno. El resto (${$(total - due("sena"))}) lo abonás en el local.`,
                $(due("sena")),
              )}
            {option(mode === "total", () => setMode("total"), "Pago total", "Dejás todo pago.", $(total))}
          </div>
          {summary}
          <Primary disabled={!mode} onClick={() => setStep(3)}>
            {mode ? "Continuar" : "Elegí cómo querés pagar"}
          </Primary>
          <Back onClick={() => setStep(1)} />
        </>
      )}

      {step === 3 && mode && (
        <>
          <h1 className="text-2xl font-semibold">¿Cómo vas a pagar {mode === "sena" ? "la seña" : "el total"}?</h1>
          <div className="space-y-3">
            {transfer &&
              option(pay === "transfer", () => setPay("transfer"), "Transferencia bancaria", "Te mostramos alias y CBU para transferir.")}
            {mp && option(pay === "mp", () => setPay("mp"), "Mercado Pago", "Tarjeta de crédito, débito o dinero en cuenta.")}
          </div>
          {summary}
          <Primary disabled={!pay || sending} onClick={place}>
            {sending ? "Confirmando…" : `Confirmar reserva · ${$(due(mode))}`}
          </Primary>
          <Back onClick={() => setStep(2)} />
        </>
      )}

      {error && <p className="text-sm text-red-400">{error}</p>}
    </section>
  );
}

function Primary({ children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} className="w-full rounded-xl p-3 font-semibold text-black disabled:opacity-40" style={{ background: "var(--brand)" }}>
      {children}
    </button>
  );
}

function Back({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full rounded-xl border border-current/20 p-3">
      ← Volver
    </button>
  );
}
