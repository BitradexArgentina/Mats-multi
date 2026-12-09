/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { MatsBrand } from "@/components/mats-brand";
import { IconArrow, IconAward, IconCal, IconCard, IconCheck, IconClock, IconHeart, IconLock, IconSpark, IconStar, IconStore, IconUser, IconWhatsApp } from "@/components/icons";
import { matsOffer, planDefaults, planMeta } from "@/lib/business";
import { planList } from "@/lib/features";
import { formatPrice } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";

export const metadata = {
  title: "Multi Mats · Reservas online, webs y sistemas a tu medida",
  description: "Tienda con turnero para cualquier negocio que trabaje con reservas, webs profesionales y sistemas automatizados con tu marca. Sin comisión por venta.",
};

type Offer = Awaited<ReturnType<typeof matsOffer>>;

/* ---------- piezas de diseño ---------- */

function Phone({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`relative rounded-[42px] border border-[var(--gold-line)] bg-[#050505] p-[9px] shadow-[0_40px_80px_-30px_rgba(0,0,0,.95),0_0_0_1px_rgba(0,0,0,.8),inset_0_1px_0_rgba(255,226,160,.18)] ${className}`}>
      <img src={src} alt={alt} className="block aspect-[390/844] w-full rounded-[34px] object-cover object-top" />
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

const SHOWCASE = [
  {
    img: "/landing/servicios.jpg",
    kicker: "Tu vidriera",
    title: "Una tienda que se ve como una marca de lujo",
    text: "Tu banner, tu logo y tus colores en una página pensada para vender. Cada servicio con su foto, duración, precio y descuento, para que tu cliente elija sin escribirte.",
    points: ["Tu link propio para Instagram y WhatsApp", "Ofertas, novedades y productos a la vista", "Código QR listo para imprimir"],
  },
  {
    img: "/landing/turnero.jpg",
    kicker: "Turnero 24 h",
    title: "Reservan solas, a cualquier hora",
    text: "Eligen el día y el horario libre, dejan la seña y listo. El sistema bloquea cada horario al instante: dos turnos jamás se pisan.",
    points: ["Horarios por profesional, con francos", "Seña por Mercado Pago o transferencia", "El cliente reprograma o cancela solo"],
  },
];

const FEATURES: [(p: { size?: number }) => ReactNode, string, string][] = [
  [IconCal, "Agenda por profesional", "Cada una con su horario, francos y su columna en la agenda del día."],
  [IconCard, "Cobro directo", "Mercado Pago o transferencia. El 100% del dinero va a tu cuenta."],
  [IconSpark, "Avisos al instante", "Una notificación en tu celular con cada reserva nueva."],
  [IconClock, "Recordatorios", "Cada cliente recibe su recordatorio antes del turno."],
  [IconUser, "Ficha de clientes", "Historial, cuánto gastó, cumpleaños y quién no vino."],
  [IconHeart, "Fidelidad", "Tarjeta de puntos, cupones y gift cards que traen clientes de vuelta."],
  [IconStore, "Tu marca", "Logo, banner, colores y textos propios. Nada de plantillas genéricas."],
  [IconLock, "Datos protegidos", "Cada negocio aislado, con su acceso y su equipo con permisos."],
];

const RUBROS = ["Estética", "Barberías", "Peluquerías", "Uñas y pestañas", "Spa y masajes", "Consultorios", "Psicología", "Nutrición", "Kinesiología", "Odontología", "Tatuajes", "Fotografía", "Clases y talleres", "Entrenadores", "Veterinarias", "Canchas y espacios"];

const CUSTOM = [
  ["Seña a tu manera", "Con seña o sin seña, el porcentaje que quieras, o el pago total por adelantado. Servicio por servicio."],
  ["Cómo te pagan", "Mercado Pago automático, transferencia o en el local. Vos elegís qué medios ofrecer."],
  ["Tus horarios", "Días, horarios, francos y descansos de cada profesional. Bloqueás lo que quieras."],
  ["Cambios y cancelaciones", "Hasta cuántas horas antes y cuántas veces puede reprogramar cada cliente."],
  ["Tu imagen", "Logo, banner, colores, fondo, tipografía y cada texto de tu tienda."],
  ["Qué se muestra", "Ordenás y ocultás secciones, y prendés solo las funciones que vas a usar."],
] as const;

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
  ["¿Puedo tener varios profesionales?", "Sí. Cada uno con su horario, sus francos y su agenda. El sistema nunca superpone turnos."],
  ["¿Puedo elegir si cobro seña?", "Sí. Elegís si pedís seña o no, qué porcentaje, o si cobrás el total por adelantado. Lo podés definir servicio por servicio."],
  ["¿Mis clientes tienen que descargar algo?", "No. Reservan desde el link en el navegador del celular, en menos de un minuto."],
];

/* ---------- página ---------- */

export default function Home() {
  return (
    <main className="store flex-1 overflow-x-hidden">
      {/* HERO */}
      <section className="relative">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[radial-gradient(60%_55%_at_50%_0%,rgba(212,170,85,.16),transparent_70%)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-8 lg:grid-cols-[1.1fr_.9fr] lg:pt-16">
          <div className="space-y-7 text-center lg:text-left">
            <MatsBrand full className="mx-auto w-full max-w-[360px] lg:mx-0" />
            <span className="tagc">Reservas online para todo tipo de negocio</span>
            <h1 className="title-grad text-[44px] leading-[1.02] sm:text-[64px]">
              Tu agenda llena.
              <span className="block bg-[image:var(--metal-text)] bg-clip-text italic text-transparent">Sin responder mensajes.</span>
            </h1>
            <p className="mx-auto max-w-lg text-[17px] leading-relaxed text-[var(--soft)] lg:mx-0">
              La tienda con turnero que trabaja por vos las 24 horas: tus clientes reservan, dejan la seña si la pedís y reciben su recordatorio. Vos solo atendés.
            </p>
            <Suspense fallback={<Ctas o={null} />}>
              <OfferCtas />
            </Suspense>
          </div>
          <div className="relative mx-auto w-full max-w-[330px]">
            <div aria-hidden className="absolute -inset-10 rounded-full bg-[radial-gradient(closest-side,rgba(212,170,85,.22),transparent)]" />
            <Phone src="/landing/tienda.jpg" alt="Tienda online con turnero" className="relative" />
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
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-px px-5 py-8 sm:grid-cols-4">
          {[
            ["0%", "comisión por venta"],
            ["24 h", "reservas sin parar"],
            ["10 min", "para tenerla lista"],
            ["100%", "del cobro es tuyo"],
          ].map(([n, t]) => (
            <div key={t} className="py-3 text-center">
              <b className="price block text-[38px] leading-none sm:text-[46px]">{n}</b>
              <span className="mt-2 block text-[12px] uppercase tracking-[.18em] text-[var(--soft)]">{t}</span>
            </div>
          ))}
        </div>
      </section>


      {/* RUBROS */}
      <section className="mx-auto max-w-5xl space-y-5 px-5 pt-16 text-center">
        <p className="eyebrow">Para cualquier negocio que trabaje con reservas</p>
        <div className="flex flex-wrap justify-center gap-2">
          {RUBROS.map((r) => (
            <span key={r} className="rounded-full border border-[var(--gold-soft)] bg-[var(--layer2)] px-3.5 py-1.5 text-[13px] text-[var(--ink)]">
              {r}
            </span>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-28 px-5 py-24">
        {/* DOLOR */}
        <section className="mx-auto max-w-3xl space-y-8">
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
          <p className="text-center text-[18px] leading-relaxed">
            Multi Mats ordena todo eso en <b className="text-[var(--pk)]">un solo link</b>. Tus clientes reservan y pagan solos; vos ves la agenda del día en el celular.
          </p>
        </section>

        {/* PRODUCTO */}
        <section className="space-y-24">
          <div className="space-y-4">
            <Kicker>El producto</Kicker>
            <H2>Diseñado para que tu negocio se vea premium</H2>
            <Lead>Cada detalle está pensado para que tu cliente confíe, elija y reserve en menos de un minuto.</Lead>
          </div>
          {SHOWCASE.map((s, i) => (
            <div key={s.title} className={`grid items-center gap-10 lg:grid-cols-2 lg:gap-20 ${i % 2 ? "lg:[&>*:first-child]:order-2" : ""}`}>
              <div className="relative mx-auto w-full max-w-[300px]">
                <div aria-hidden className="absolute -inset-8 rounded-full bg-[radial-gradient(closest-side,rgba(212,170,85,.16),transparent)]" />
                <Phone src={s.img} alt={s.title} className="relative" />
              </div>
              <div className="space-y-5 text-center lg:text-left">
                <p className="eyebrow">
                  {String(i + 1).padStart(2, "0")} · {s.kicker}
                </p>
                <h3 className="title-grad text-[32px] leading-[1.1] sm:text-[40px]">{s.title}</h3>
                <p className="text-[16px] leading-relaxed text-[var(--soft)]">{s.text}</p>
                <ul className="mx-auto max-w-sm space-y-2.5 text-left lg:mx-0">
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
        <section className="space-y-10">
          <div className="space-y-4">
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

        {/* PERSONALIZABLE */}
        <section className="space-y-10">
          <div className="space-y-4">
            <Kicker>Todo personalizable</Kicker>
            <H2>Tu negocio, tus reglas</H2>
            <Lead>Cada tienda se configura a su medida. Nada de reglas fijas que no encajan con tu forma de trabajar.</Lead>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CUSTOM.map(([t, d], i) => (
              <div key={t} className="card-soft flex gap-4 p-5">
                <span className="price text-[30px] leading-none opacity-80">{String(i + 1).padStart(2, "0")}</span>
                <span>
                  <b className="block text-[16px]">{t}</b>
                  <span className="mt-1 block text-[14px] leading-snug text-[var(--soft)]">{d}</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* ACADEMIA */}
        <section className="relative overflow-hidden rounded-[28px] border border-[var(--gold-line)] bg-[linear-gradient(160deg,#16120c,#080706)] px-6 py-14 sm:px-12">
          <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[radial-gradient(closest-side,rgba(212,170,85,.18),transparent)]" />
          <div className="relative grid items-center gap-10 lg:grid-cols-[.8fr_1.2fr]">
            <Phone src="/landing/academia.jpg" alt="Academia online con campus propio" className="mx-auto w-[min(300px,80%)]" />
            <div className="space-y-6">
              <div className="space-y-4 text-center lg:text-left">
                <p className="eyebrow">Academia online</p>
                <h2 className="title-grad text-[34px] leading-[1.08] sm:text-[46px]">
                  Vendé tus cursos con <em className="bg-[image:var(--metal-text)] bg-clip-text text-transparent">tu propio campus</em>
                </h2>
                <p className="text-[16px] leading-relaxed text-[var(--soft)]">
                  Sumá a tu tienda una academia con tu logo y tus colores. Tus clientas compran la formación y entran a un campus privado desde el celular, sin que tengas que hacer nada a mano.
                </p>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2">
                {[
                  ["Cobro flexible", "Seña, cuotas o pago total, con Mercado Pago o transferencia. Sin comisión."],
                  ["Acceso al instante", "Al aprobarse el pago, la alumna recibe su usuario y clave por WhatsApp."],
                  ["Campus completo", "Clases en video, avance, examen final y certificado verificable."],
                  ["Todo bajo control", "Alumnas, pagos, cuotas y vencimientos en tu panel."],
                ].map(([t, d]) => (
                  <li key={t} className="card flex items-start gap-4 !rounded-2xl p-5">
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
          </div>
        </section>

        {/* CÓMO FUNCIONA */}
        <section className="space-y-10">
          <div className="space-y-4">
            <Kicker>Empezar es simple</Kicker>
            <H2>Tres pasos y estás vendiendo</H2>
          </div>
          <ol className="grid gap-4 lg:grid-cols-3">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="card relative overflow-hidden !rounded-2xl p-6">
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
        <section className="relative overflow-hidden rounded-[28px] border border-[var(--gold-line)] bg-[linear-gradient(160deg,#16120c,#080706)] px-6 py-14 sm:px-12">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[radial-gradient(closest-side,rgba(212,170,85,.22),transparent)]" />
          <div className="relative grid items-center gap-10 lg:grid-cols-[1.1fr_.9fr]">
            <div className="space-y-5 text-center lg:text-left">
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
                <li key={t} className="card flex items-start gap-4 !rounded-2xl p-5">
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
        <section className="mx-auto max-w-3xl space-y-10">
          <div className="space-y-4">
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
                    <td className="p-4">{k}</td>
                    <td className="bg-[rgba(212,170,85,.08)] p-4 font-semibold">
                      <span className="inline-flex items-center gap-2">
                        <span className="text-[var(--pk)]">
                          <IconCheck size={15} />
                        </span>
                        {a}
                      </span>
                    </td>
                    <td className="p-4 text-[var(--soft)]">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* PRECIO */}
        <Suspense fallback={null}>
          <Price />
        </Suspense>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl space-y-10">
          <div className="space-y-4">
            <Kicker>Preguntas frecuentes</Kicker>
            <H2>Lo que más nos preguntan</H2>
          </div>
          <div className="space-y-3">
            {FAQ.map(([q, a]) => (
              <details key={q} className="card-soft group p-5 [&_summary::-webkit-details-marker]:hidden">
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
        <section className="card relative overflow-hidden !rounded-3xl px-6 py-16 text-center">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_80%_at_50%_0%,rgba(212,170,85,.2),transparent_70%)]" />
          <div className="relative mx-auto max-w-2xl space-y-6">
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

      <footer className="border-t border-[var(--gold-soft)] px-5 py-10 text-center">
        <MatsBrand className="mx-auto w-[120px]" />
        <p className="mt-3 text-[12px] uppercase tracking-[.2em] text-[var(--soft)]">Estrategia. Creación. Evolución.</p>
        <p className="mt-4 text-[12px] text-[var(--soft)]">
          © {new Date().getFullYear()} Multi Mats ·{" "}
          <Link href="/login" className="underline-offset-2 hover:underline">
            Ingresar a mi panel
          </Link>
        </p>
      </footer>
    </main>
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
        <Link href="/demo" className="btn btn-outline !rounded-2xl">
          Ver demo
        </Link>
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

const HIGHLIGHTS: [string, string][] = [
  ["turnero", "Tienda con tu marca y turnero 24 h con seña"],
  ["academia", "Academia online con campus, cuotas y certificado"],
  ["mp_auto", "Mercado Pago automático: se confirma solo"],
  ["clientes", "Ficha de clientas e historial"],
  ["avisos", "Recordatorios por email"],
  ["giftcards", "Gift cards, cupones y fidelidad"],
  ["invitados", "Equipo con permisos"],
  ["stats", "Estadísticas y caja del día"],
  ["diseno", "Diseño libre: colores, fondo y secciones"],
  ["soporte", "Soporte directo por WhatsApp"],
];

async function Price() {
  const [o, meta, plans] = await Promise.all([matsOffer(), planMeta(), planDefaults()]);
  const list = Object.entries(meta)
    .filter(([, v]) => v?.label && Number(v.price) > 0)
    .sort((a, b) => (a[1].order ?? 9) - (b[1].order ?? 9));
  if (!list.length) return null;
  return (
    <section className="mx-auto max-w-6xl space-y-10">
      <div className="space-y-4 text-center">
        <Kicker>Planes</Kicker>
        <H2>Un plan para cada etapa. Cero comisiones.</H2>
        <p className="mx-auto max-w-2xl text-[16px] text-[var(--soft)]">
          Abono mensual fijo: lo que cobrás es 100% tuyo. Probá {o.trial} días gratis, sin tarjeta, y elegí el plan cuando quieras.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {list.map(([k, v]) => {
          const top = k === "pro";
          const on = planList(k, plans);
          const pts = HIGHLIGHTS.filter(([f]) => on.includes(f)).map(([, t]) => t);
          const more = Math.max(0, on.length - pts.length);
          return (
            <div
              key={k}
              className={`relative flex flex-col rounded-[24px] p-px ${top ? "bg-[linear-gradient(160deg,rgba(240,210,140,.8),rgba(212,170,85,.15)_45%,rgba(212,170,85,.55))] shadow-[0_40px_80px_-40px_rgba(212,170,85,.4)]" : "bg-[var(--line)]"}`}
            >
              <div className="flex flex-1 flex-col gap-5 rounded-[23px] bg-[linear-gradient(180deg,#15120d,#0a0908)] p-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <b className="text-[13px] uppercase tracking-[.2em] text-[var(--pk)]">{v.label}</b>
                    {top && <span className="badge badge-gold !px-3 !py-1 !text-[10px]">Más elegido</span>}
                  </div>
                  <p className="min-h-[44px] text-[14px] leading-snug text-[var(--soft)]">{v.hint}</p>
                </div>
                <div>
                  <b className="price block text-[40px] leading-none">{formatPrice(Number(v.price), "ARS")}</b>
                  <span className="mt-1 block text-[13px] text-[var(--soft)]">por mes</span>
                </div>
                <ul className="flex-1 space-y-2 text-[14px]">
                  {pts.map((t) => (
                    <li key={t} className="flex items-start gap-2.5">
                      <span className="mt-0.5 text-[var(--pk)]">
                        <IconCheck size={15} />
                      </span>
                      {t}
                    </li>
                  ))}
                  {more > 0 && <li className="pl-6 text-[13px] text-[var(--soft)]">y {more} funciones más</li>}
                </ul>
                <Link href="/empezar" className={`btn ${top ? "btn-primary" : "btn-outline"} !min-h-[52px] !rounded-2xl text-[15px]`}>
                  Probar {o.trial} días gratis
                </Link>
              </div>
            </div>
          );
        })}
      </div>
      <p className="flex items-center justify-center gap-2 text-center text-[13px] text-[var(--soft)]">
        <IconAward size={15} /> Sin tarjeta para empezar · Sin comisión por venta · Pausás cuando quieras
        {o.months < 12 ? ` · Pagando el año, ${12 - o.months} meses gratis` : ""}
      </p>
    </section>
  );
}
