import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatPrice } from "@/lib/format";
import { whenLabel } from "@/lib/slots";
import { createClient } from "@/lib/supabase/server";
import type { Brand, Contact, Payments } from "@/types/db";

export const metadata = { title: "Tu reserva" };

type View = {
  no: number;
  total: number;
  due: number;
  pay: "transfer" | "mp" | "vip";
  pay_status: "pendiente" | "pagado" | "no_pago";
  status: string;
  created_at: string;
  business: { slug: string; name: string; payments: Payments; contact: Contact; brand: Brand; currency: string; tz: string; hold: number };
  bookings: { service: string; s: string; e: string; status: string }[];
};

export default function OrderPage({ params }: PageProps<"/pedido/[token]">) {
  return (
    <Suspense fallback={<p className="p-6 text-sm opacity-60">Cargando…</p>}>
      <Order params={params} />
    </Suspense>
  );
}

async function Order({ params }: Pick<PageProps<"/pedido/[token]">, "params">) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("order_view", { p_token: token });
  if (!data) notFound();
  const o = data as unknown as View;
  const b = o.business;
  const $ = (n: number) => formatPrice(n, b.currency);
  const p = b.payments;
  const dark = (b.brand.theme ?? "dark") === "dark";
  const wa = b.contact.whatsapp?.replace(/\D/g, "");
  const waText = encodeURIComponent(`Hola! Te envío el comprobante del pedido #${o.no} (${$(o.due)}).`);

  const status =
    o.pay_status === "pagado"
      ? { t: "¡Turno confirmado!", d: "Ya recibimos tu pago. Te esperamos." }
      : o.pay_status === "no_pago"
        ? { t: "Reserva vencida", d: "No registramos el pago a tiempo y el horario se liberó." }
        : { t: "Reserva pendiente de pago", d: `Guardamos tu horario por ${b.hold} horas. Pagá ${$(o.due)} para confirmarlo.` };

  return (
    <main
      className={`flex min-h-full flex-1 justify-center p-4 ${dark ? "bg-neutral-950 text-neutral-100" : "bg-white text-neutral-900"}`}
      style={{ "--brand": b.brand.primary ?? "#c084fc" } as React.CSSProperties}
    >
      <section className="w-full max-w-xl space-y-5">
        <Link href={`/${b.slug}`} className="text-sm opacity-70">
          ← {b.name}
        </Link>
        <div>
          <p className="text-sm opacity-60">Pedido #{o.no}</p>
          <h1 className="text-2xl font-semibold">{status.t}</h1>
          <p className="opacity-80">{status.d}</p>
        </div>

        <ul className="space-y-2 rounded-xl border border-current/10 p-3 text-sm">
          {o.bookings.map((k) => (
            <li key={k.s + k.service}>
              <b>{k.service}</b>
              <span className="block opacity-70">
                {whenLabel(k.s, Math.round((Date.parse(k.e) - Date.parse(k.s)) / 60000), b.tz)}
              </span>
            </li>
          ))}
          <li className="flex justify-between border-t border-current/10 pt-2">
            <span>Total</span>
            <b>{$(o.total)}</b>
          </li>
          {o.due !== o.total && (
            <li className="flex justify-between">
              <span>Seña</span>
              <b>{$(o.due)}</b>
            </li>
          )}
        </ul>

        {o.pay_status === "pendiente" && o.pay === "transfer" && (
          <div className="space-y-2 rounded-xl border border-current/10 p-4">
            <h2 className="font-semibold">Transferí {$(o.due)}</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              {p.titular && <Row k="Titular" v={p.titular} />}
              {p.banco && <Row k="Banco" v={p.banco} />}
              {p.alias && <Row k="Alias" v={p.alias} />}
              {p.cbu && <Row k="CBU" v={p.cbu} />}
              {p.cvu && <Row k="CVU" v={p.cvu} />}
            </dl>
            {p.instrucciones && <p className="text-sm opacity-70">{p.instrucciones}</p>}
            <p className="text-sm opacity-70">Anotá el número de pedido #{o.no} en el concepto.</p>
            {wa && (
              <a
                href={`https://wa.me/${wa}?text=${waText}`}
                target="_blank"
                rel="noopener"
                className="block rounded-xl p-3 text-center font-semibold text-black"
                style={{ background: "var(--brand)" }}
              >
                Enviar comprobante por WhatsApp
              </a>
            )}
          </div>
        )}

        {o.pay_status === "pendiente" && o.pay === "mp" && p.mplink && (
          <div className="space-y-2 rounded-xl border border-current/10 p-4">
            <h2 className="font-semibold">Pagá {$(o.due)} con Mercado Pago</h2>
            <p className="text-sm opacity-70">Ingresá exactamente {$(o.due)} y anotá el pedido #{o.no}.</p>
            <a
              href={p.mplink}
              target="_blank"
              rel="noopener"
              className="block rounded-xl p-3 text-center font-semibold text-black"
              style={{ background: "var(--brand)" }}
            >
              Pagar con Mercado Pago
            </a>
          </div>
        )}

        <p className="text-xs opacity-50">Guardá este link para ver el estado de tu reserva.</p>
      </section>
    </main>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt className="opacity-60">{k}</dt>
      <dd className="font-mono">{v}</dd>
    </>
  );
}
