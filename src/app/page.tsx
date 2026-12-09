import Link from "next/link";
import { Suspense } from "react";
import { MatsBrand } from "@/components/mats-brand";
import { matsOffer } from "@/lib/business";
import { formatPrice } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";

export const metadata = {
  title: "Multi Mats · Turnos online y tienda para tu centro de estética",
  description: "Tu tienda con turnero, seña por Mercado Pago o transferencia y panel para manejar todo desde el celular. Sin comisión por venta.",
};

const FEATURES = [
  ["📅", "Turnero 24 h", "Tus clientas eligen servicio, día y horario solas. Nunca se pisan dos turnos."],
  ["💳", "Seña automática", "Cobran con tu Mercado Pago o por transferencia. El 100% es tuyo."],
  ["👥", "Agenda por profesional", "Cada una con su horario, francos y su columna en la agenda del día."],
  ["🔔", "Avisos al instante", "Te llega una notificación al celular con cada reserva nueva."],
  ["🔁", "Cambios sin llamarte", "La clienta reprograma o cancela sola desde su link."],
  ["🎁", "Fidelidad y promos", "Cupones, gift cards, tarjeta de puntos y cumpleaños."],
  ["🗂️", "Ficha de clientas", "Historial, cuánto gastó, quién no vino y a quién escribirle."],
  ["🎨", "Tu marca", "Tu logo, tus colores y tus textos. Se ve como tuya, no como una plantilla."],
] as const;

const COMPARE = [
  ["Comisión por cada venta", "0%", "Depende"],
  ["Plan de prueba gratis", "Sí", "No siempre"],
  ["Cobrás directo en tu Mercado Pago", "Sí", "A veces por intermediario"],
  ["Recordatorio por WhatsApp", "Incluido", "Muchas veces se paga aparte"],
  ["Tienda con tu diseño", "Sí", "Diseño fijo"],
  ["Soporte por WhatsApp", "Directo", "Por ticket"],
] as const;

export default function Home() {
  return (
    <main className="store mx-auto w-full max-w-3xl flex-1 space-y-10 px-5 pb-16 pt-8">
      <header className="space-y-5 text-center">
        <MatsBrand full className="mx-auto w-full max-w-[520px]" />
        <p className="eyebrow">Turnos online para centros de estética</p>
        <h1 className="title-grad text-[38px] leading-[1.05] sm:text-[48px]">
          Tu agenda llena, <em>sin responder mensajes</em>
        </h1>
        <p className="mx-auto max-w-xl text-[16px] text-[var(--soft)]">
          Tienda con turnero, seña por Mercado Pago o transferencia y un panel para manejar todo desde el celular. Lista en 10 minutos.
        </p>
        <Suspense fallback={<Ctas trial={15} wa="" />}>
          <OfferCtas />
        </Suspense>
      </header>

      <section className="space-y-4">
        <h2 className="title-grad text-center text-[30px]">Todo lo que tu salón necesita</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {FEATURES.map(([icon, title, text]) => (
            <div key={title} className="card space-y-1.5 !rounded-xl p-3.5">
              <span className="text-[24px] leading-none">{icon}</span>
              <b className="block text-[14.5px] leading-tight">{title}</b>
              <span className="block text-[12.5px] leading-snug text-[var(--soft)]">{text}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="title-grad text-center text-[30px]">Cómo funciona</h2>
        <ol className="space-y-2.5">
          {[
            ["Te anotás", "Completás el nombre de tu negocio y tu WhatsApp. Te activamos la prueba gratis."],
            ["Cargás tu marca", "Logo, servicios, precios y horarios. El panel te guía paso a paso."],
            ["Compartís tu link", "Lo ponés en Instagram y WhatsApp, imprimís el QR y las reservas entran solas."],
          ].map(([t, d], i) => (
            <li key={t} className="card flex items-center gap-3 !rounded-xl p-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[var(--gold-line)] font-semibold text-[var(--pk)]">{i + 1}</span>
              <span>
                <b className="block text-[15px]">{t}</b>
                <span className="block text-[13px] text-[var(--soft)]">{d}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-4">
        <h2 className="title-grad text-center text-[30px]">Multi Mats vs. otras plataformas</h2>
        <div className="card overflow-hidden !rounded-xl">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--hair)] text-[12px] text-[var(--soft)]">
                <th className="p-3 font-medium" />
                <th className="p-3 font-semibold text-[var(--pk)]">Multi Mats</th>
                <th className="p-3 font-medium">Otras</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([k, a, b]) => (
                <tr key={k} className="border-b border-[var(--hair)] last:border-0">
                  <td className="p-3">{k}</td>
                  <td className="p-3 font-semibold">✓ {a}</td>
                  <td className="p-3 text-[var(--soft)]">{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Suspense fallback={null}>
        <Price />
      </Suspense>

      <footer className="muted pt-4 text-center text-xs">© {new Date().getFullYear()} Multi Mats · Estrategia. Creación. Evolución.</footer>
    </main>
  );
}

async function OfferCtas() {
  const o = await matsOffer();
  return <Ctas trial={o.trial} wa={o.wa} />;
}

function Ctas({ trial, wa }: { trial: number; wa: string }) {
  return (
    <div className="mx-auto grid max-w-md gap-2.5">
      <Link href="/empezar" className="btn btn-primary !min-h-14 text-[16px]">
        Probar gratis {trial} días
      </Link>
      <div className="grid grid-cols-2 gap-2.5">
        <Link href="/demo" className="btn btn-outline">
          👀 Ver demo
        </Link>
        {wa ? (
          <a href={waLink(wa, "¡Hola! Quiero saber más de Multi Mats para mi negocio 😊")} target="_blank" className="btn btn-outline">
            💬 Consultar
          </a>
        ) : (
          <Link href="/login" className="btn btn-outline">
            Ingresar
          </Link>
        )}
      </div>
      <p className="muted text-xs">Sin tarjeta. Sin comisión por venta. Cancelás cuando quieras.</p>
    </div>
  );
}

async function Price() {
  const o = await matsOffer();
  return (
    <section className="card space-y-3 p-5 text-center">
      <p className="eyebrow">Precio</p>
      {o.price ? (
        <div className="space-y-2">
          {o.founder && o.founder < o.price && o.left > 0 ? (
            <>
              <span className="inline-block rounded-full border border-[var(--gold-line)] px-3 py-1 text-[12px] font-semibold text-[var(--pk)]">
                Precio fundador · quedan {o.left} lugares
              </span>
              <p>
                <s className="muted mr-2 text-[18px]">{formatPrice(o.price, "ARS")}</s>
                <b className="title-metal font-head text-[44px] leading-none">{formatPrice(o.founder, "ARS")}</b>
                <span className="block text-[14px] text-[var(--soft)]">por mes, fijo para siempre · todo incluido · sin comisión por venta</span>
              </p>
            </>
          ) : (
            <p>
              <b className="title-metal font-head text-[44px] leading-none">{formatPrice(o.price, "ARS")}</b>
              <span className="block text-[14px] text-[var(--soft)]">por mes · todo incluido · sin comisión por venta</span>
            </p>
          )}
          {o.months < 12 && <p className="text-[13px] text-[var(--soft)]">O pagá el año y llevate {12 - o.months} meses gratis.</p>}
        </div>
      ) : (
        <p className="text-[15px] text-[var(--soft)]">Un abono mensual fijo, sin comisión por venta. Escribinos y te pasamos el precio.</p>
      )}
      <Link href="/empezar" className="btn btn-primary mx-auto max-w-sm">
        Empezar mi prueba de {o.trial} días
      </Link>
    </section>
  );
}
