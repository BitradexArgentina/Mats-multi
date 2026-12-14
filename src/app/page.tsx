/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { PlanBuy } from "@/components/plan-buy";
import { Fragment, Suspense, type ReactNode } from "react";
import { formatPrice } from "@/lib/format";
import { MatsBrand } from "@/components/mats-brand";
import { LandingAcademia } from "@/components/landing-academia";
import { IconArrow, IconAward, IconCal, IconCard, IconCheck, IconClock, IconHeart, IconLock, IconSpark, IconStar, IconStore, IconUser, IconWhatsApp } from "@/components/icons";
import { matsOffer, planDefaults, planMeta, recentSales, salesPromo } from "@/lib/business";
import { RecentSales } from "@/components/recent-sales";
import { PromoPopup } from "@/components/promo-popup";
import { planList } from "@/lib/features";
import { waLink } from "@/lib/whatsapp";

export const metadata = {
  title: "Multi Mats · Reservas online, webs y sistemas a tu medida",
  description: "Tienda con turnero para cualquier negocio que trabaje con reservas, webs profesionales y sistemas automatizados con tu marca. Sin comisión por venta.",
};

type Offer = Awaited<ReturnType<typeof matsOffer>>;

/* ---------- piezas de diseño ---------- */

function Phone({ src, alt, className = "", made = false }: { src: string; alt: string; className?: string; made?: boolean }) {
  return (
    <div className={`relative ${className}`}>
      <div className="relative rounded-[42px] border border-[var(--gold-line)] bg-[#050505] p-[9px] shadow-[0_40px_80px_-30px_rgba(0,0,0,.95),0_0_0_1px_rgba(0,0,0,.8),inset_0_1px_0_rgba(255,226,160,.18)]">
        <img src={src} alt={alt} className="block aspect-[390/844] w-full rounded-[34px] object-cover object-top" />
      </div>
      {made && (
        <div className="mt-3 flex items-center justify-center gap-2">
          <span className="text-[10px] uppercase tracking-[.2em] text-[var(--soft)]">Hecho con</span>
          <img src="/brand/mats-logo-foot.webp" alt="Mats" className="h-auto w-[78px]" />
        </div>
      )}
    </div>
  );
}

function Kicker({ children }: { children: ReactNode }) {
  return <p className="eyebrow text-center">{children}</p>;
}

function H2({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <h2 className={`title-grad text-center text-[34px] leading-[1.08] sm:text-[46px] ${className}`}>{children}</h2>;
}

function Lead({ children }: { children: ReactNode }) {
  return <p className="mx-auto max-w-xl text-center text-[16px] leading-relaxed text-[var(--soft)] sm:text-[17px]">{children}</p>;
}

/* ---------- contenido ---------- */

const PAINS = [
  "Respondés el mismo «¿tenés turno?» veinte veces por día.",
  "Clientes que reservan, no avisan y no vienen.",
  "Huecos en la agenda que nadie ve.",
  "Señas que hay que perseguir y anotar a mano.",
];

const SHOWCASE: { img: string; kicker: string; title: string; text: string; points: string[]; wide?: boolean }[] = [
  {
    img: "/landing/demo/turnero.jpg",
    kicker: "Turnero 24 h",
    title: "Reservan solos, a cualquier hora",
    text: "Eligen el día y el horario libre, dejan la seña y listo. El sistema bloquea cada horario al instante: dos turnos jamás se pisan.",
    points: ["Horarios por profesional, con francos", "Seña por Mercado Pago o transferencia", "El cliente reprograma o cancela solo"],
  },
  {
    img: "/landing/demo/servicios.jpg",
    kicker: "Tu vidriera",
    title: "Una tienda que se ve como una marca de lujo",
    text: "Tu banner, tu logo y tus colores. Cada servicio con su foto, duración y precio, para que tu cliente elija sin escribirte.",
    points: ["Tu link propio para Instagram y WhatsApp", "Gift cards, promos y novedades", "Código QR listo para imprimir"],
  },
  {
    img: "/landing/tarjeta-turno.jpg",
    kicker: "Después de reservar",
    title: "Su tarjeta de turno, lista para compartir",
    text: "Cada cliente recibe una tarjeta premium con tu logo, su nombre y su servicio. La sube a su historia y te etiqueta: publicidad gratis en cada reserva.",
    points: ["Recordatorio antes del turno", "Link para reprogramar o cancelar", "Formato historia con tu @"],
    wide: true,
  },
  {
    img: "/landing/gift-card.jpg",
    kicker: "Gift cards",
    title: "Vendé gift cards con tu marca",
    text: "Tus clientes regalan un servicio o un monto desde tu tienda. La gift card llega digital, lista para mandar por WhatsApp, imprimir o subir a la historia. Ventas extra y clientes nuevos que llegan regalados.",
    points: ["Pago por Mercado Pago o transferencia", "Código único con saldo y vencimiento", "Se usa al reservar, sin hacer nada a mano"],
    wide: true,
  },
];

const FEATURES: [(p: { size?: number }) => ReactNode, string, string][] = [
  [IconCal, "Agenda por profesional", "Cada una con su horario, francos y su columna en la agenda del día."],
  [IconCard, "Cobro directo", "Mercado Pago o transferencia. El 100% del dinero va a tu cuenta."],
  [IconSpark, "Avisos al instante", "Una notificación en tu celular con cada reserva nueva."],
  [IconClock, "Recordatorios", "Cada cliente recibe su recordatorio antes del turno."],
  [IconUser, "Ficha de clientes", "Historial, cuánto gastó, cumpleaños y quién no vino."],
  [IconHeart, "Fidelidad", "Tarjeta de puntos, cupones y gift cards que traen clientes de vuelta."],
  [IconStore, "Seña a tu manera", "Con o sin seña, el porcentaje que quieras o el total, servicio por servicio."],
  [IconLock, "Datos protegidos", "Cada negocio aislado, con su acceso y su equipo con permisos."],
];

const RUBROS = ["Estética", "Barberías", "Peluquerías", "Uñas y pestañas", "Spa y masajes", "Consultorios", "Psicología", "Kinesiología", "Odontología", "Tatuajes", "Fotografía", "Clases y talleres", "Entrenadores", "Canchas y espacios"];

const STEPS = [
  ["Te anotás", "Nombre de tu negocio y tu WhatsApp. Te activamos la prueba en el día."],
  ["Cargás tu marca", "Logo, banner, servicios y horarios. El panel te guía paso a paso."],
  ["Compartís tu link", "En tu bio de Instagram, tus estados y en el QR del mostrador."],
];

const COMPARE = [
  ["Comisión por cada venta", "0%", "Depende"],
  ["Prueba gratis", "Sí", "No siempre"],
  ["Cobrás en tu Mercado Pago", "Directo", "Con intermediario"],
  ["Recordatorios", "Incluidos", "Se pagan aparte"],
  ["Diseño con tu marca", "Completo", "Fijo"],
  ["Soporte", "WhatsApp directo", "Por ticket"],
] as const;

const FAQ = [
  ["¿Necesito saber de tecnología?", "No. Si usás WhatsApp, podés usar Multi Mats. Te acompañamos en la puesta en marcha y el panel te guía en cada paso."],
  ["¿Cobran comisión por cada turno?", "No. Pagás un abono fijo por mes y el 100% de lo que cobrás es tuyo, directo en tu Mercado Pago o tu cuenta."],
  ["¿Qué pasa cuando termina la prueba?", "Elegís si seguís. Si no activás, tu tienda se pausa sin borrar nada, y la retomás cuando quieras."],
  ["¿Sirve para mi rubro?", "Sí. Funciona para cualquier negocio que trabaje con turnos o reservas: estética, barberías, consultorios, estudios, clases, canchas y mucho más. Y si necesitás algo distinto, lo armamos a tu medida."],
  ["¿Puedo elegir si cobro seña?", "Sí. Elegís si pedís seña o no, qué porcentaje, o si cobrás el total por adelantado. Lo podés definir servicio por servicio."],
  ["¿Puedo vender cursos sin tener tienda de turnos?", "Sí. El plan Academia trae solo la academia con su campus: tu link abre directo en tus cursos. Y si después querés turnos, lo sumás sin perder nada."],
];

/* ---------- página ---------- */

export default function Home() {
  return (
    <main className="store flex-1 overflow-x-hidden">
      {/* HERO */}
      <section className="relative">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[radial-gradient(60%_55%_at_50%_0%,rgba(212,170,85,.16),transparent_70%)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-5 pb-10 pt-6 lg:grid-cols-[1.1fr_.9fr] lg:pt-14">
          <div className="space-y-5 text-center lg:text-left">
            <MatsBrand full className="mx-auto w-full max-w-[360px] lg:mx-0" />
            <span className="tagc">Reservas online para todo tipo de negocio</span>
            <h1 className="title-grad text-[44px] leading-[1.02] sm:text-[64px]">
              Tu agenda llena.
              <span className="block bg-[image:var(--metal-text)] bg-clip-text italic text-transparent">Sin responder mensajes.</span>
            </h1>
            <p className="mx-auto max-w-lg text-[17px] leading-relaxed text-[var(--soft)] lg:mx-0">
              La tienda con turnero que trabaja por vos las 24 horas: tus clientes reservan, dejan la seña si la pedís y reciben su recordatorio. Vos solo atendés.
            </p>
            <figure className="mx-auto max-w-lg border-l-2 border-[var(--pk)] pl-4 text-left lg:mx-0">
              <blockquote className="font-display text-[19px] italic leading-snug text-[var(--ink)] sm:text-[21px]">«Tus ingresos pueden crecer únicamente hasta donde crezca tu mente.»</blockquote>
              <figcaption className="mt-1.5 text-[11px] uppercase tracking-[.18em] text-[var(--soft)]">T. Harv Eker · Los secretos de la mente millonaria</figcaption>
            </figure>
            <Suspense fallback={<Ctas o={null} />}>
              <OfferCtas />
            </Suspense>
            <a href="#academia" className="mx-auto flex w-fit items-center gap-3 rounded-2xl border border-[var(--gold-line)] bg-[rgba(212,170,85,.06)] px-4 py-3 text-left transition hover:bg-[rgba(212,170,85,.12)] lg:mx-0">
              <span className="icn h-9 w-9 shrink-0">
                <IconAward size={18} />
              </span>
              <span>
                <b className="block text-[14.5px]">¿Das cursos? Tené tu academia online</b>
                <span className="block text-[12.5px] text-[var(--soft)]">Campus propio, cobro en pesos y certificado</span>
              </span>
              <span className="text-[var(--pk)]">
                <IconArrow size={16} />
              </span>
            </a>
          </div>
          <div className="relative mx-auto w-full max-w-[290px]">
            <div aria-hidden className="absolute -inset-10 rounded-full bg-[radial-gradient(closest-side,rgba(212,170,85,.22),transparent)]" />
            <Phone src="/landing/demo/aura-estetica.jpg" alt="Tienda demo Aura Estética" className="relative" />
            <div className="card !absolute -left-10 bottom-[7%] hidden w-[190px] !rounded-2xl p-3.5 sm:block">
              <p className="eyebrow !text-[9.5px]">Nueva reserva</p>
              <b className="mt-1 block text-[14px]">Lifting de pestañas</b>
              <span className="block text-[12.5px] text-[var(--soft)]">Jueves 10 · 15:30 hs</span>
              <span className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--pk)]">
                <IconCheck size={14} /> Seña cobrada
              </span>
            </div>
            <div className="card !absolute -right-8 top-[34%] hidden w-[170px] !rounded-2xl p-3.5 sm:block">
              <p className="eyebrow !text-[9.5px]">Hoy</p>
              <b className="price mt-1 block text-[26px] leading-none">$184.000</b>
              <span className="block text-[12px] text-[var(--soft)]">9 turnos confirmados</span>
            </div>
          </div>
        </div>
      </section>

      {/* CIFRAS */}
      <section className="border-y border-[var(--gold-soft)] bg-[linear-gradient(180deg,#0d0b08,#080706)]">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-px px-5 py-4 sm:grid-cols-4">
          {[
            ["0%", "comisión por venta"],
            ["24 h", "reservas sin parar"],
            ["10 min", "para tenerla lista"],
            ["100%", "del cobro es tuyo"],
          ].map(([n, t]) => (
            <div key={t} className="py-2 text-center">
              <b className="price block text-[38px] leading-none sm:text-[46px]">{n}</b>
              <span className="mt-2 block text-[12px] uppercase tracking-[.18em] text-[var(--soft)]">{t}</span>
            </div>
          ))}
        </div>
      </section>


      {/* RUBROS */}
      <section className="mx-auto max-w-5xl space-y-3 px-5 pt-8 text-center">
        <p className="eyebrow">Para cualquier negocio que trabaje con reservas</p>
        <div className="flex flex-wrap justify-center gap-2">
          {RUBROS.map((r) => (
            <span key={r} className="rounded-full border border-[var(--gold-soft)] bg-[var(--layer2)] px-3.5 py-1.5 text-[13px] text-[var(--ink)]">
              {r}
            </span>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-14 px-5 py-10 lg:space-y-20 lg:py-14">
        {/* DOLOR */}
        <section className="mx-auto max-w-3xl space-y-5">
          <Kicker>El problema</Kicker>
          <H2>Tu tiempo vale más que contestar el chat</H2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {PAINS.map((p) => (
              <li key={p} className="card-soft flex items-start gap-3 p-4 text-[15px] leading-snug">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--pk)]" />
                {p}
              </li>
            ))}
          </ul>
          <p className="text-center text-[17px] leading-relaxed">
            Multi Mats ordena todo eso en <b className="text-[var(--pk)]">un solo link</b>. Tus clientes reservan y pagan solos; vos ves la agenda del día en el celular.
          </p>
        </section>

        {/* DEMOS */}
        <Demos />

        {/* PRODUCTO */}
        <section className="space-y-10 lg:space-y-14">
          <div className="space-y-3">
            <Kicker>Tu turnero online</Kicker>
            <H2>Reservan, pagan y vuelven. Solos.</H2>
            <Lead>Cada detalle está pensado para que tu cliente confíe, elija y reserve en menos de un minuto.</Lead>
          </div>
          {SHOWCASE.map((s, i) => (
            <div key={s.title} className={`grid items-center gap-6 lg:grid-cols-2 lg:gap-16 ${i % 2 ? "lg:[&>*:first-child]:order-2" : ""}`}>
              <div className={`relative mx-auto w-full ${s.wide ? "max-w-[560px]" : "max-w-[260px]"}`}>
                <div aria-hidden className="absolute -inset-8 rounded-full bg-[radial-gradient(closest-side,rgba(212,170,85,.16),transparent)]" />
                {s.wide ? <img src={s.img} alt={s.title} loading="lazy" className="relative block w-full rounded-[18px] shadow-[0_30px_60px_-30px_rgba(0,0,0,.95)]" /> : <Phone src={s.img} alt={s.title} className="relative" />}
              </div>
              <div className="space-y-4 text-center lg:text-left">
                <p className="eyebrow">
                  {String(i + 1).padStart(2, "0")} · {s.kicker}
                </p>
                <h3 className="title-grad text-[30px] leading-[1.1] sm:text-[40px]">{s.title}</h3>
                <p className="text-[15.5px] leading-relaxed text-[var(--soft)]">{s.text}</p>
                <ul className="mx-auto max-w-sm space-y-2 text-left lg:mx-0">
                  {s.points.map((p) => (
                    <li key={p} className="flex items-center gap-3 text-[15px]">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[var(--gold-line)] text-[var(--pk)]">
                        <IconCheck size={13} />
                      </span>
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </section>

        {/* FUNCIONES */}
        <section className="space-y-6">
          <div className="space-y-3">
            <Kicker>Todo incluido</Kicker>
            <H2>Lo que hoy pagás en cuatro apps, en una</H2>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {FEATURES.map(([Icon, title, text]) => (
              <div key={title} className="card lift space-y-2.5 !rounded-2xl p-4 sm:p-5">
                <span className="icn h-11 w-11">
                  <Icon size={21} />
                </span>
                <b className="block text-[15px] leading-tight sm:text-[16px]">{title}</b>
                <span className="block text-[13px] leading-snug sm:text-[14px] text-[var(--soft)]">{text}</span>
              </div>
            ))}
          </div>
        </section>

        {/* PRECIO */}
        <Suspense fallback={null}>
          <Price />
        </Suspense>

        {/* ACADEMIA */}
        <LandingAcademia />

        {/* CÓMO FUNCIONA */}
        <section className="space-y-6">
          <div className="space-y-3">
            <Kicker>Empezar es simple</Kicker>
            <H2>Tres pasos y estás vendiendo</H2>
          </div>
          <ol className="grid gap-4 lg:grid-cols-3">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="card relative overflow-hidden !rounded-2xl p-5">
                <span aria-hidden className="price absolute -right-1 -top-4 text-[96px] leading-none opacity-15">
                  {i + 1}
                </span>
                <p className="eyebrow">Paso {i + 1}</p>
                <b className="mt-2 block font-display text-[26px] font-semibold">{t}</b>
                <span className="mt-1 block text-[14.5px] leading-snug text-[var(--soft)]">{d}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* AGENCIA */}
        <section className="relative overflow-hidden rounded-[28px] border border-[var(--gold-line)] bg-[linear-gradient(160deg,#16120c,#080706)] px-5 py-8 sm:px-10">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[radial-gradient(closest-side,rgba(212,170,85,.22),transparent)]" />
          <div className="relative grid items-center gap-6 lg:grid-cols-[1.1fr_.9fr]">
            <div className="space-y-4 text-center lg:text-left">
              <p className="eyebrow">Más que un turnero</p>
              <h2 className="title-grad text-[34px] leading-[1.08] sm:text-[46px]">
                Diseñamos lo que tu negocio <em className="bg-[image:var(--metal-text)] bg-clip-text text-transparent">necesita</em>
              </h2>
              <p className="text-[16px] leading-relaxed text-[var(--soft)]">
                Multi Mats es también un estudio digital. Creamos webs profesionales a tu manera, en cualquier rubro, y armamos sistemas automatizados o semiautomatizados según lo que necesite tu negocio. Todo con tu marca, cuidado al detalle.
              </p>
              <Suspense fallback={null}>
                <AgencyCta />
              </Suspense>
            </div>
            <ul className="space-y-3">
              {[
                ["Webs profesionales", "Sitios a medida para cualquier nicho, rápidos y pensados para vender."],
                ["Sistemas automatizados", "Pedidos, reservas, cobros, avisos y reportes que trabajan solos."],
                ["Tu marca al detalle", "Identidad, colores y textos coherentes en cada pantalla."],
              ].map(([t, d]) => (
                <li key={t} className="card flex items-start gap-4 !rounded-2xl p-4">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[var(--gold-line)] text-[var(--pk)]">
                    <IconCheck size={14} />
                  </span>
                  <span>
                    <b className="block text-[16px]">{t}</b>
                    <span className="mt-1 block text-[14px] leading-snug text-[var(--soft)]">{d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* COMPARACIÓN */}
        <section className="mx-auto max-w-3xl space-y-6">
          <div className="space-y-3">
            <Kicker>La diferencia</Kicker>
            <H2>Multi Mats frente a otras plataformas</H2>
          </div>
          <div className="card overflow-hidden !rounded-2xl">
            <table className="w-full text-left text-[14px]">
              <thead>
                <tr className="border-b border-[var(--gold-soft)] text-[11px] uppercase tracking-[.16em]">
                  <th className="p-4 font-medium text-[var(--soft)]" />
                  <th className="bg-[rgba(212,170,85,.08)] p-4 font-semibold text-[var(--pk)]">Multi Mats</th>
                  <th className="p-4 font-medium text-[var(--soft)]">Otras</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map(([k, a, b]) => (
                  <tr key={k} className="border-b border-[var(--hair)] last:border-0">
                    <td className="p-3 sm:p-4">{k}</td>
                    <td className="bg-[rgba(212,170,85,.08)] p-3 font-semibold sm:p-4">
                      <span className="inline-flex items-center gap-2">
                        <span className="text-[var(--pk)]">
                          <IconCheck size={15} />
                        </span>
                        {a}
                      </span>
                    </td>
                    <td className="p-3 text-[var(--soft)] sm:p-4">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl space-y-6">
          <div className="space-y-3">
            <Kicker>Preguntas frecuentes</Kicker>
            <H2>Lo que más nos preguntan</H2>
          </div>
          <div className="space-y-2.5">
            {FAQ.map(([q, a]) => (
              <details key={q} className="card-soft group p-4 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-semibold">
                  {q}
                  <span className="text-[22px] font-light leading-none text-[var(--pk)] transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-[15px] leading-relaxed text-[var(--soft)]">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* CIERRE */}
        <section className="card relative overflow-hidden !rounded-3xl px-5 py-10 text-center">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_80%_at_50%_0%,rgba(212,170,85,.2),transparent_70%)]" />
          <div className="relative mx-auto max-w-2xl space-y-4">
            <span className="mx-auto flex w-fit items-center gap-1 text-[var(--pk)]">
              {[0, 1, 2, 3, 4].map((i) => (
                <IconStar key={i} size={16} />
              ))}
            </span>
            <h2 className="title-grad text-[38px] leading-[1.05] sm:text-[54px]">
              Tu próximo cliente está buscando turno <em className="bg-[image:var(--metal-text)] bg-clip-text text-transparent">ahora mismo</em>
            </h2>
            <p className="text-[17px] text-[var(--soft)]">Que te encuentre lista. Activá tu tienda hoy y recibí tu primera reserva esta semana.</p>
            <Suspense fallback={<Ctas o={null} />}>
              <OfferCtas />
            </Suspense>
          </div>
        </section>
      </div>

      <section className="px-5 pb-12 pt-2 text-center">
        <p className="mx-auto max-w-2xl font-display text-[26px] italic leading-snug sm:text-[34px]">
          <span className="bg-[image:var(--metal-text)] bg-clip-text text-transparent">Invertir en tu negocio es invertir en vos.</span>
        </p>
        <p className="mt-2 text-[12px] uppercase tracking-[.22em] text-[var(--soft)]">El mejor momento para empezar es hoy</p>
      </section>

      <Suspense fallback={null}>
        <SalesExtras />
      </Suspense>

      <footer className="border-t border-[var(--gold-soft)] px-5 py-7 text-center">
        <MatsBrand full className="mx-auto w-[170px]" />
        <p className="mt-4 text-[12px] text-[var(--soft)]">
          © {new Date().getFullYear()} Mats ·{" "}
          <Link href="/login" className="underline-offset-2 hover:underline">
            Ingresar a mi panel
          </Link>
        </p>
      </footer>
    </main>
  );
}

/** Promo emergente (si Maty la prendió) y avisos de compras reales recientes. */
async function SalesExtras() {
  const [promo, sales, meta, o] = await Promise.all([salesPromo(), recentSales(), planMeta(), matsOffer()]);
  const labels = Object.fromEntries(Object.entries(meta).map(([k, v]) => [k, v?.label || k]));
  // El precio fundador solo se anuncia si de verdad es más barato que el plan más económico.
  const minPrice = Math.min(...Object.values(meta).map((v) => Number(v?.price) || Infinity));
  const href = promo?.link || (promo?.to === "wa" ? (o.wa ? waLink(o.wa, `Hola, vi la promo «${promo?.title ?? ""}» de Multi Mats y quiero más info.`) : "#planes") : promo?.to || "#planes");
  return (
    <>
      {promo && (promo.title || promo.text) && <PromoPopup id={`ventas:${promo.v ?? ""}`} title={promo.title ?? ""} text={promo.text ?? ""} img={promo.img || undefined} cta={promo.cta} href={href} />}
      <RecentSales sales={sales} labels={labels} founder={o.founder && o.left > 0 && o.founder < minPrice ? { price: o.founder, left: o.left } : null} />
    </>
  );
}

async function AgencyCta() {
  const o = await matsOffer();
  if (!o.wa) return null;
  return (
    <a
      href={waLink(o.wa, "Hola, quiero contarles mi proyecto para una web o un sistema a medida.")}
      target="_blank"
      className="btn btn-outline mx-auto !min-h-[54px] max-w-xs !rounded-2xl lg:mx-0"
    >
      <IconWhatsApp size={18} /> Contanos tu proyecto
    </a>
  );
}

async function OfferCtas() {
  return <Ctas o={await matsOffer()} />;
}

function Ctas({ o }: { o: Offer | null }) {
  const trial = o?.trial ?? 15;
  return (
    <div className="mx-auto max-w-md space-y-3 lg:mx-0">
      <Link href="/empezar" className="btn btn-primary !min-h-[58px] !rounded-2xl text-[16.5px]">
        Probar gratis {trial} días <IconArrow size={18} />
      </Link>
      <div className="grid grid-cols-2 gap-3">
        <a href="#demos" className="btn btn-outline !rounded-2xl">
          Ver demos
        </a>
        {o?.wa ? (
          <a href={waLink(o.wa, "Hola, quiero saber más de Multi Mats para mi negocio.")} target="_blank" className="btn btn-outline !rounded-2xl">
            <IconWhatsApp size={18} /> Hablar
          </a>
        ) : (
          <Link href="/login" className="btn btn-outline !rounded-2xl">
            Ingresar
          </Link>
        )}
      </div>
      <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[12.5px] text-[var(--soft)] lg:justify-start">
        {["Sin tarjeta", "Sin comisión", "Cancelás cuando quieras"].map((t) => (
          <span key={t} className="inline-flex items-center gap-1.5">
            <span className="text-[var(--pk)]">
              <IconCheck size={13} />
            </span>
            {t}
          </span>
        ))}
      </p>
    </div>
  );
}

const DEMOS = [
  { slug: "aura-estetica", name: "Aura Estética", rubro: "Estética y belleza", tags: ["Turnos con seña", "Productos", "Cursos de colorimetría"] },
  { slug: "fox-barber", name: "Fox Barber Club", rubro: "Barbería", tags: ["Turnos por barbero", "Productos", "Curso de barbería"] },
  { slug: "clinica-vitalis", name: "Clínica Vitalis", rubro: "Clínica y odontología", tags: ["Turnos por especialista", "Productos", "Curso de RCP"] },
  { slug: "lingua-idiomas", name: "Lingua Idiomas", rubro: "Idiomas y clases", tags: ["Clases online", "Gift cards", "Campus de inglés"] },
  { slug: "bloom-yoga", name: "Bloom Yoga", rubro: "Yoga, pilates y bienestar", tags: ["Clases y pase libre", "Productos", "Profesorado de yoga"] },
];

/** Las 5 tiendas demo reales: se pueden recorrer, reservar de prueba y ver su academia. */
function Demos() {
  return (
    <section id="demos" className="scroll-mt-6 space-y-6">
      <div className="space-y-3">
        <Kicker>Tiendas reales, funcionando</Kicker>
        <H2>Así se va a ver tu negocio</H2>
        <Lead>Cinco negocios demo hechos con Multi Mats, cada uno con su tienda, su turnero y su academia. Entrá, mirá y probá cómo reserva tu cliente.</Lead>
      </div>
      <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
        {DEMOS.map((d) => (
          <div key={d.slug} className="w-[230px] shrink-0 snap-center space-y-5 lg:w-auto">
            <Link href={`/${d.slug}`} className="block transition hover:-translate-y-1">
              <Phone src={`/landing/demo/${d.slug}.jpg`} alt={`Tienda demo ${d.name}`} made />
            </Link>
            <div className="space-y-2 pt-1 text-center">
              <p className="eyebrow !text-[10px]">{d.rubro}</p>
              <b className="block font-display text-[21px] leading-tight">{d.name}</b>
              <div className="flex flex-wrap justify-center gap-1.5">
                {d.tags.map((t) => (
                  <span key={t} className="rounded-full border border-[var(--gold-soft)] px-2.5 py-0.5 text-[11px] text-[var(--soft)]">
                    {t}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link href={`/${d.slug}`} className="btn btn-primary !min-h-10 !rounded-xl !px-2 text-[13px]">
                  Ver tienda
                </Link>
                <Link href={`/${d.slug}/academia`} className="btn btn-outline !min-h-10 !rounded-xl !px-2 text-[13px]">
                  Ver academia
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="text-center text-[13px] text-[var(--soft)]">Son negocios de demostración: recorré todo y mirá el turnero, la tienda y la academia como los ve tu cliente.</p>
    </section>
  );
}

const HIGHLIGHTS: [string, string][] = [
  ["turnero", "Tienda con tu marca y turnero 24 h con seña"],
  ["academia", "Academia online con campus, cuotas y certificado"],
  ["mp_auto", "Mercado Pago automático: se confirma solo"],
  ["clientes", "Ficha de clientes e historial"],
  ["avisos", "Recordatorios por email"],
  ["giftcards", "Gift cards, cupones y fidelidad"],
  ["invitados", "Equipo con permisos"],
  ["stats", "Estadísticas y caja del día"],
  ["diseno", "Diseño libre: colores, fondo y secciones"],
  ["soporte", "Soporte directo por WhatsApp"],
];

/** Funciones ordenadas como se venden: primero lo que el cliente ve, después lo que ahorra trabajo. */
const SALE_GROUPS: { title: string; keys: [string, string][] }[] = [
  { title: "Tu tienda y tu turnero", keys: [["turnero", "Turnero online 24 h con seña"], ["fotos", "Logo, banner y fotos de cada servicio"], ["diseno", "Diseño libre: colores, fondo y secciones"], ["trabajos", "Carrusel de trabajos (antes y después)"], ["studio", "Página del studio con reseñas"], ["promo", "Promo emergente al entrar"]] },
  { title: "Turnos sin trabajo extra", keys: [["reagendar", "El cliente reagenda o cancela solo"], ["semana", "Agenda semanal"], ["espera", "Lista de espera automática"], ["sobreturno", "Turnos extra fuera de agenda"], ["retoque", "Aviso de retoque para que vuelva"]] },
  { title: "Cobros", keys: [["mp_auto", "Mercado Pago automático"], ["cobros", "Caja del día por medio de pago"], ["stats", "Estadísticas de ingresos y clientes"]] },
  { title: "Vender más", keys: [["giftcards", "Gift cards con tu marca"], ["cupones", "Cupones de descuento"], ["fidelidad", "Tarjeta de fidelidad con sellos"]] },
  { title: "Tus clientes", keys: [["clientes", "Ficha de cada cliente con historial"], ["cumple", "Cumpleaños con saludo listo"], ["noshow", "Control de ausencias («No vino»)"]] },
  { title: "Avisos automáticos", keys: [["push", "Aviso en tu celular por cada reserva"], ["avisos", "Recordatorio por email al cliente"], ["gcal", "Turnos en Google Calendar"]] },
  { title: "Academia online", keys: [["academia", "Academia con tu marca y campus de estudiantes"], ["aca_cuotas", "Cursos en cuotas"], ["aca_examen", "Examen y certificado verificable"], ["aca_vivo", "Clases en vivo con cupo"], ["aca_comu", "Comunidad de estudiantes"], ["aca_ref", "Código para recomendar"], ["aca_kit", "Kit de materiales"], ["aca_mentoria", "Mentorías individuales"]] },
  { title: "Tu panel", keys: [["invitados", "Equipo con permisos"], ["backups", "Copias de seguridad"], ["frases", "Frase motivadora del día"], ["musica", "Música en tu panel"], ["soporte", "Soporte directo con Mats"]] },
];

/** Las partes de la academia vienen con la academia (igual que en hasFeature). */
const has = (on: readonly string[], f: string) => (f.startsWith("aca_") ? on.includes("academia") : on.includes(f));

async function Price() {
  const [o, meta, plans] = await Promise.all([matsOffer(), planMeta(), planDefaults()]);
  const list = Object.entries(meta)
    .filter(([, v]) => v?.label && Number(v.price) > 0)
    .sort((a, b) => (a[1].order ?? 9) - (b[1].order ?? 9));
  if (!list.length) return null;
  const all = SALE_GROUPS.flatMap((g) => g.keys.map(([k]) => k));
  const from = Math.min(...list.map(([, v]) => Number(v.price)));
  return (
    <section id="planes" className="mx-auto max-w-6xl scroll-mt-6 space-y-8">
      <div className="space-y-3 text-center">
        <Kicker>Planes</Kicker>
        <H2>Todo un equipo digital, desde menos de lo que cuesta un café al día</H2>
        <p className="mx-auto max-w-2xl text-[16px] text-[var(--soft)]">
          Tienda, turnero, cobros, avisos, fidelización y academia: lo que hoy pagarías en varias apps, en un solo abono mensual fijo. El plan más simple equivale a{" "}
          <b className="text-[var(--ink)]">{formatPrice(Math.ceil(from / 30 / 10) * 10, "ARS")} por día</b> (se paga una vez por mes), sin comisión: lo que cobrás es 100% tuyo.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {list.map(([k, v]) => {
          const top = k === "pro";
          const on = planList(k, plans);
          // Siempre sale de lo que está tildado en el Panel maestro → Planes; los textos propios se suman arriba.
          const own = (v.bullets ?? []).filter(Boolean).slice(0, 3);
          const pts = [...own, ...HIGHLIGHTS.filter(([f]) => on.includes(f)).map(([, t]) => t)].slice(0, 6);
          const count = all.filter((f) => has(on, f)).length;
          return (
            <div
              key={k}
              className={`relative flex flex-col rounded-[24px] p-px ${top ? "bg-[linear-gradient(160deg,rgba(240,210,140,.8),rgba(212,170,85,.15)_45%,rgba(212,170,85,.55))] shadow-[0_40px_80px_-40px_rgba(212,170,85,.4)]" : "bg-[var(--line)]"}`}
            >
              <div className="flex flex-1 flex-col gap-4 rounded-[23px] bg-[linear-gradient(180deg,#15120d,#0a0908)] p-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <b className="text-[13px] uppercase tracking-[.2em] text-[var(--pk)]">{v.label}</b>
                    {top && <span className="badge badge-gold !px-3 !py-1 !text-[10px]">Más elegido</span>}
                  </div>
                  <p className="text-[14px] leading-snug text-[var(--soft)] lg:min-h-[44px]">{v.hint}</p>
                </div>
                <PlanBuy k={k} price={Number(v.price)} pros={Math.max(1, Number(v.pros) || 1)} proPrice={Number(v.pro_price) || 0} top={top} trial={o.trial} />
                <p className="text-[12px] uppercase tracking-[.16em] text-[var(--pk)]">{count} herramientas incluidas</p>
                <ul className="space-y-2 text-[14px]">
                  {pts.map((t) => (
                    <li key={t} className="flex items-start gap-2.5">
                      <span className="mt-0.5 text-[var(--pk)]">
                        <IconCheck size={15} />
                      </span>
                      {t}
                    </li>
                  ))}
                </ul>
                <details className="group mt-auto rounded-xl border border-[var(--hair)] [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-[13.5px] font-semibold">
                    Ver todo lo que incluye
                    <span className="text-[18px] font-light leading-none text-[var(--pk)] transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <div className="space-y-3 px-3 pb-3">
                    {SALE_GROUPS.map((g) => {
                      const inc = g.keys.filter(([f]) => has(on, f));
                      if (!inc.length) return null;
                      return (
                        <div key={g.title}>
                          <p className="eyebrow !text-[9.5px]">{g.title}</p>
                          <ul className="mt-1 space-y-1 text-[13px]">
                            {inc.map(([f, t]) => (
                              <li key={f} className="flex items-start gap-2">
                                <span className="mt-0.5 text-[var(--pk)]">
                                  <IconCheck size={13} />
                                </span>
                                {t}
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                </details>
              </div>
            </div>
          );
        })}
      </div>

      {/* Comparación completa, ordenada por grupos para decidir rápido */}
      <div className="space-y-3">
        <h3 className="title-grad text-center text-[26px] leading-tight sm:text-[32px]">Compará los planes</h3>
        <div className="no-scrollbar card overflow-x-auto !rounded-2xl">
          <table className="w-full min-w-[560px] table-fixed text-left text-[13px] leading-snug">
            <thead>
              <tr className="border-b border-[var(--gold-soft)]">
                <th className="sticky left-0 z-[1] w-[170px] bg-[#0d0b08] p-3 sm:w-[300px]" />
                {list.map(([k, v]) => (
                  <th key={k} className={`p-3 text-center text-[11px] uppercase tracking-[.14em] ${k === "pro" ? "bg-[rgba(212,170,85,.08)] text-[var(--pk)]" : "text-[var(--soft)]"}`}>
                    {v.label}
                    <span className="price mt-1 block text-[15px] normal-case tracking-normal">{formatPrice(Number(v.price), "ARS")}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SALE_GROUPS.map((g) => (
                <Fragment key={g.title}>
                  <tr>
                    <td colSpan={list.length + 1} className="sticky left-0 bg-[#0d0b08] px-3 pb-1.5 pt-4 text-[10.5px] font-semibold uppercase tracking-[.18em] text-[var(--pk)]">
                      {g.title}
                    </td>
                  </tr>
                  {g.keys.map(([f, t]) => (
                    <tr key={f} className="border-b border-[var(--hair)]">
                      <td className="sticky left-0 z-[1] bg-[#0d0b08] px-3 py-2.5">{t}</td>
                      {list.map(([k]) => (
                        <td key={k} className={`px-2 py-2.5 text-center ${k === "pro" ? "bg-[rgba(212,170,85,.08)]" : ""}`}>
                          {has(planList(k, plans), f) ? (
                            <span className="inline-flex text-[var(--pk)]">
                              <IconCheck size={16} />
                            </span>
                          ) : (
                            <span className="text-[var(--soft)] opacity-40">—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </Fragment>
              ))}
              <tr>
                <td className="sticky left-0 z-[1] bg-[#0d0b08] px-3 py-2.5">Profesionales incluidos</td>
                {list.map(([k, v]) => (
                  <td key={k} className={`p-3 text-center font-semibold ${k === "pro" ? "bg-[rgba(212,170,85,.08)]" : ""}`}>
                    {Math.max(1, Number(v.pros) || 1)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-center text-[12px] text-[var(--soft)] sm:hidden">Deslizá la tabla para ver todos los planes →</p>
      </div>

      <p className="flex items-center justify-center gap-2 text-center text-[13px] text-[var(--soft)]">
        <IconAward size={15} /> Sin tarjeta para empezar · Sin comisión por venta · Pausás cuando quieras
        {o.months < 12 ? ` · Pagando el año, ${12 - o.months} meses gratis` : ""}
      </p>
    </section>
  );
}
