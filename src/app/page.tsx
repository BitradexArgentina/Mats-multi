/* eslint-disable @next/next/no-img-element */
import Link from "@/components/link";
import { BillingProvider, BillingToggle, PlanBuy } from "@/components/plan-buy";
import { BookingPhone } from "@/components/landing/booking-phone";
import { Reveal } from "@/components/landing/reveal";
import { StickyCta } from "@/components/landing/sticky-cta";
import "@/components/landing/landing.css";
import { Suspense, type ReactNode } from "react";
import { MatsBrand } from "@/components/mats-brand";
import { LandingAcademia } from "@/components/landing-academia";
import { IconArrow, IconCheck, IconHeart, IconLock, IconSpark, IconUser, IconWhatsApp } from "@/components/icons";
import { matsOffer, planDefaults, planMeta, recentSales, salesPromo } from "@/lib/business";
import { RecentSales } from "@/components/recent-sales";
import { PromoPopup } from "@/components/promo-popup";
import { planList } from "@/lib/features";
import { SALE_GROUPS, planHas, planLimits } from "@/lib/plan-sales";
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
        <img src={src} alt={alt} loading="lazy" decoding="async" className="block aspect-[390/844] w-full rounded-[34px] object-cover object-top" />
      </div>
      {made && (
        <div className="mt-3 flex items-center justify-center gap-2">
          <span className="text-[10px] uppercase tracking-[.2em] text-[var(--soft)]">Hecho con</span>
          <img src="/brand/mats-logo-foot.webp" alt="Mats" loading="lazy" decoding="async" className="h-auto w-[78px]" />
        </div>
      )}
    </div>
  );
}

function H2({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <h2 className={`title-grad text-balance text-center text-[36px] leading-[1.05] sm:text-[52px] ${className}`}>{children}</h2>;
}

function Lead({ children }: { children: ReactNode }) {
  return <p className="mx-auto max-w-xl text-pretty text-center text-[16px] leading-relaxed text-[var(--soft)] sm:text-[17px]">{children}</p>;
}

function Gold({ children }: { children: ReactNode }) {
  return <em className="bg-[image:var(--metal-text)] bg-clip-text pr-[.06em] text-transparent">{children}</em>;
}

/* ---------- contenido ---------- */

const PAINS = ["Clientes que reservan, no avisan y no vienen.", "Huecos en la agenda que nadie ve.", "Señas que hay que perseguir y anotar a mano."];

const MORE: [(p: { size?: number }) => ReactNode, string, string][] = [
  [IconUser, "Ficha de clientes", "Historial, cuánto gastó, cumpleaños y quién no vino."],
  [IconHeart, "Fidelidad", "Tarjeta de sellos y cupones que traen clientes de vuelta."],
  [IconSpark, "Avisos al instante", "Una notificación en tu celular con cada reserva nueva."],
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
  ["¿Qué trae la prueba gratis?", "Tu tienda con turnero online, fotos y diseño con tu marca, agenda semanal, fichas de clientes, avisos en tu celular y la agenda para historias de Instagram (5 diseños y el color que elijas)."],
  ["¿Qué pasa cuando termina la prueba?", "Elegís si seguís. Si no activás, tu tienda se pausa sin borrar nada, y la retomás cuando quieras."],
  ["¿Sirve para mi rubro?", "Sí. Funciona para cualquier negocio que trabaje con turnos o reservas: estética, barberías, consultorios, estudios, clases, canchas y mucho más. Y si necesitás algo distinto, lo armamos a tu medida."],
  ["¿Puedo elegir si cobro seña?", "Sí. Elegís si pedís seña o no, qué porcentaje, o si cobrás el total por adelantado. Lo podés definir servicio por servicio."],
  ["¿Puedo vender cursos sin tener tienda de turnos?", "Sí. El plan Academia trae solo la academia con su campus: tu link abre directo en tus cursos. Y si después querés turnos, lo sumás sin perder nada."],
];

/* ---------- página ---------- */

export default function Home() {
  return (
    <main className="store lx flex-1 overflow-x-clip">
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 pt-4 lg:pt-6">
        <MatsBrand full link className="w-[132px] lg:w-[170px]" />
        <nav aria-label="Secciones" className="hidden gap-8 text-[14.5px] text-[var(--soft)] lg:flex">
          {[
            ["#funciones", "Funciones"],
            ["#demos", "Demos"],
            ["#planes", "Planes"],
            ["#academia", "Academia"],
            ["#preguntas", "Preguntas"],
          ].map(([h, t]) => (
            <a key={h} href={h} className="transition hover:text-[var(--ink)]">
              {t}
            </a>
          ))}
        </nav>
        <Link href="/login" className="btn btn-outline !min-h-[44px] !w-auto !rounded-full !px-5 !text-[14px]">
          Ingresar
        </Link>
      </header>

      {/* PORTADA */}
      <section id="portada" className="mx-auto grid max-w-6xl items-center gap-11 px-5 pb-12 pt-9 lg:grid-cols-[1.15fr_.85fr] lg:gap-24 lg:pb-20 lg:pt-12">
        <div className="space-y-6 text-center lg:text-left">
          <h1 className="title-grad text-[45px] leading-[.98] sm:text-[66px] lg:text-[78px]">
            Tu agenda llena.
            <span className="block">
              <Gold>Sin responder mensajes.</Gold>
            </span>
          </h1>
          <p className="mx-auto max-w-lg text-pretty text-[17px] leading-relaxed text-[var(--soft)] lg:mx-0 lg:text-[18px]">
            Tu tienda con turnero trabaja las 24 horas: tus clientes reservan, dejan la seña y reciben su recordatorio. Vos solo atendés.
          </p>
          <Suspense fallback={<Ctas o={null} />}>
            <OfferCtas />
          </Suspense>
        </div>
        <BookingPhone />
      </section>

      {/* RUBROS */}
      <section aria-label="Rubros que usan reservas online" className="lx-tape">
        <div>
          {[false, true].map((copy) => (
            <ul key={String(copy)} aria-hidden={copy || undefined}>
              {RUBROS.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-20 px-5 py-16 lg:space-y-32 lg:py-28">
        {/* PROBLEMA */}
        <section className="grid gap-4 lg:grid-cols-12">
          <Reveal className="lx-tile lg:col-span-7">
            <div aria-hidden className="space-y-2.5">
              <p className="lx-bub">Hola, ¿tenés turno para hoy?</p>
              <p className="lx-bub">¿Y mañana a la tarde?</p>
              <p className="lx-bub is-me">Dejame que me fije y te aviso</p>
              <p className="lx-bub">Ah, ya reservé en otro lado. Gracias igual</p>
            </div>
            <h2 className="title-grad mt-8 text-balance text-[36px] leading-[1.03] sm:text-[52px]">Tu tiempo vale más que contestar el chat</h2>
          </Reveal>
          <Reveal delay={90} className="lx-tile flex flex-col justify-between gap-8 lg:col-span-5">
            <ul>
              {PAINS.map((p) => (
                <li key={p} className="border-b border-[var(--gold-soft)] py-4 text-[17px] leading-snug first:pt-0">
                  {p}
                </li>
              ))}
            </ul>
            <p className="font-display text-[27px] leading-[1.15]">
              Multi Mats ordena todo eso en <Gold>un solo link</Gold>. Tus clientes reservan y pagan solos; vos ves la agenda en el celular.
            </p>
          </Reveal>
        </section>

        {/* FUNCIONES */}
        <section id="funciones" className="scroll-mt-8 space-y-9 lg:space-y-12">
          <Reveal className="space-y-4">
            <H2>Reservan, pagan y vuelven. Solos.</H2>
            <Lead>Lo que hoy resolvés con cuatro apps y un cuaderno, en una sola.</Lead>
          </Reveal>
          <div className="grid gap-4 lg:grid-cols-12">
            <Reveal className="lx-tile grid gap-6 sm:grid-cols-2 lg:col-span-7">
              <div className="flex flex-col">
                <h3>Reservan solos, a cualquier hora</h3>
                <p className="lx-p">Eligen el día y el horario libre, dejan la seña y listo. Cada horario se bloquea al instante: dos turnos jamás se pisan.</p>
                <Checks items={["Horarios y francos por profesional", "Con seña, sin seña o pago total", "El cliente reprograma o cancela solo"]} />
              </div>
              <div className="lx-shot h-[330px] sm:mt-auto sm:-mb-14 sm:h-[350px]">
                <img src="/landing/demo/turnero.webp" alt="Turnero de la demo Fox Barber, con días y horarios para elegir" loading="lazy" decoding="async" className="object-[50%_69%] sm:object-[50%_93%]" />
              </div>
            </Reveal>
            <Reveal delay={90} className="lx-tile flex flex-col gap-6 lg:col-span-5">
              <div>
                <h3>Una tienda con tu marca</h3>
                <p className="lx-p">Tu logo, tus colores y cada servicio con foto y precio, en tu propio link y con QR para imprimir.</p>
              </div>
              <div className="lx-shot -mb-12 h-[300px]">
                <img src="/landing/demo/servicios.webp" alt="Servicios de la demo Aura Estética" loading="lazy" decoding="async" className="object-[50%_27%]" />
              </div>
            </Reveal>

            <Reveal className="lx-tile is-gold flex flex-col justify-between gap-8 lg:col-span-4">
              <b className="font-display text-[128px] font-semibold lining-nums leading-[.8] tracking-[-.04em]">0%</b>
              <div>
                <h3>de comisión por venta</h3>
                <p className="lx-p">Cobrás en tu Mercado Pago o por transferencia. Cada peso va directo a tu cuenta.</p>
              </div>
            </Reveal>
            <Reveal delay={90} className="lx-tile flex flex-col justify-between gap-8 lg:col-span-4">
              <div aria-hidden className="rounded-[20px] border border-[var(--gold-soft)] bg-[#0b0906] p-4 text-[13.5px]">
                <span className="flex items-center justify-between">
                  <b className="text-[var(--pk)]">Recordatorio de tu turno</b>
                  <span className="lx-sample">Ejemplo</span>
                </span>
                <p className="mt-2 leading-snug text-[var(--soft)]">Te esperamos mañana a las 15:30 hs.</p>
                <span className="mt-3 grid grid-cols-2 gap-2 text-center text-[12.5px] font-semibold">
                  <span className="rounded-xl bg-[image:var(--metal)] py-2 text-[#17130b]">Confirmo que voy</span>
                  <span className="rounded-xl border border-[var(--gold-line)] py-2">Cambiar día</span>
                </span>
              </div>
              <div>
                <h3>Menos ausencias</h3>
                <p className="lx-p">Cada cliente recibe su recordatorio por email y confirma con un toque.</p>
              </div>
            </Reveal>
            <Reveal delay={180} className="lx-tile flex flex-col justify-between gap-8 lg:col-span-4">
              <div aria-hidden className="lx-ag">
                <div>Ana<i className="b b2" /><i /><i className="b" /><i /></div>
                <div>Leo<i /><i className="b" /><i className="b b2" /><i className="b" /></div>
                <div>Sol<i className="b" /><i /><i /><i className="b b2" /></div>
              </div>
              <div>
                <h3>Agenda por profesional</h3>
                <p className="lx-p">Cada integrante con su horario, sus francos y su columna en el día.</p>
              </div>
            </Reveal>

            <Reveal className="lx-tile flex flex-col gap-6 lg:col-span-6">
              <img src="/landing/gift-card.webp" alt="Gift card digital de ejemplo" width={1200} height={786} loading="lazy" decoding="async" className="aspect-[16/10] w-full rounded-[18px] object-cover" />
              <div>
                <h3>Vendé gift cards con tu marca</h3>
                <p className="lx-p">Tus clientes regalan un servicio o un monto. Llega digital, con código, saldo y vencimiento, y se usa al reservar.</p>
              </div>
            </Reveal>
            <Reveal delay={90} className="lx-tile flex flex-col gap-6 lg:col-span-6">
              <img src="/landing/tarjeta-turno.webp" alt="Tarjeta de turno confirmado de ejemplo" width={1200} height={675} loading="lazy" decoding="async" className="aspect-[16/10] w-full rounded-[18px] object-cover" />
              <div>
                <h3>Una tarjeta para subir a la historia</h3>
                <p className="lx-p">Cada reserva genera una tarjeta con tu logo. Tu cliente la comparte, te etiqueta y te recomienda gratis.</p>
              </div>
            </Reveal>

            <Reveal className="lx-tile flex flex-col justify-between gap-8 lg:col-span-5">
              <div>
                <h3>Armado rápido con IA</h3>
                <p className="lx-p">Sacale una foto a tu lista de precios y se cargan los servicios. También escribe los textos de tu marca y toma los colores de tu logo.</p>
              </div>
              <a href="#planes" className="flex w-fit items-center gap-2 py-2 text-[15px] font-semibold text-[var(--pk)]">
                Ver qué trae cada plan <IconArrow size={16} />
              </a>
            </Reveal>
            <Reveal delay={90} className="lx-tile lg:col-span-7">
              <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
                {MORE.map(([Icon, t, d]) => (
                  <li key={t} className="flex gap-3.5">
                    <span className="mt-0.5 shrink-0 text-[var(--pk)]">
                      <Icon size={22} />
                    </span>
                    <span>
                      <b className="block text-[16px] leading-tight">{t}</b>
                      <span className="mt-1 block text-[14.5px] leading-snug text-[var(--soft)]">{d}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </section>

        {/* DEMOS */}
        <Demos />

        {/* PRECIO */}
        <Suspense fallback={null}>
          <Price />
        </Suspense>

        {/* ACADEMIA */}
        <Reveal>
          <LandingAcademia />
        </Reveal>
        <AcademyDemos />

        {/* CÓMO FUNCIONA */}
        <section className="space-y-9">
          <Reveal>
            <H2>Tres pasos y estás vendiendo</H2>
          </Reveal>
          <ol className="grid gap-4 lg:grid-cols-3">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="flex">
                <Reveal delay={i * 90} className="lx-tile flex flex-1 items-start gap-5 lg:flex-col lg:gap-10">
                  <span aria-hidden className="price !font-[family-name:var(--font-display)] text-[60px] !lining-nums leading-[.8] lg:text-[84px]">
                    {i + 1}
                  </span>
                  <div>
                    <h3>{t}</h3>
                    <p className="lx-p">{d}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </section>

        {/* AGENCIA */}
        <section className="grid gap-4 lg:grid-cols-12">
          <Reveal className="lx-tile space-y-6 lg:col-span-7">
            <h2 className="title-grad text-balance text-[36px] leading-[1.05] sm:text-[52px]">¿Necesitás algo más que un turnero?</h2>
            <p className="max-w-xl text-pretty text-[16px] leading-relaxed text-[var(--soft)]">
              Multi Mats es también un estudio digital. Creamos webs profesionales en cualquier rubro y sistemas automatizados según lo que necesite tu negocio, siempre con tu marca.
            </p>
            <Suspense fallback={null}>
              <AgencyCta />
            </Suspense>
          </Reveal>
          <Reveal delay={90} className="lx-tile lg:col-span-5">
            <ul className="divide-y divide-[var(--gold-soft)]">
              {[
                ["Webs profesionales", "Sitios a medida, rápidos y pensados para vender."],
                ["Sistemas automatizados", "Pedidos, reservas, cobros, avisos y reportes que trabajan solos."],
                ["Tu marca al detalle", "Identidad, colores y textos coherentes en cada pantalla."],
              ].map(([t, d]) => (
                <li key={t} className="py-4 first:pt-0 last:pb-0">
                  <b className="block text-[17px]">{t}</b>
                  <span className="mt-1 block text-[14.5px] leading-snug text-[var(--soft)]">{d}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>

        {/* COMPARACIÓN */}
        <Reveal className="mx-auto max-w-3xl space-y-8">
          <H2>Multi Mats frente a otras plataformas</H2>
          <div className="lx-tile !p-0">
            <table className="w-full text-left text-[14px] sm:text-[15px]">
              <thead>
                <tr className="border-b border-[var(--gold-soft)]">
                  <td className="p-4" />
                  <th scope="col" className="bg-[rgba(212,170,85,.1)] p-3 font-semibold text-[var(--pk)] sm:p-4">Multi Mats</th>
                  <th scope="col" className="p-3 font-medium text-[var(--soft)] sm:p-4">Otras</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map(([k, a, b]) => (
                  <tr key={k} className="border-b border-[var(--hair)] last:border-0">
                    <th scope="row" className="p-3 font-normal sm:p-4">{k}</th>
                    <td className="bg-[rgba(212,170,85,.1)] p-3 font-semibold sm:p-4">{a}</td>
                    <td className="p-3 text-[var(--soft)] sm:p-4">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>

        {/* PREGUNTAS */}
        <section id="preguntas" className="grid scroll-mt-8 gap-8 lg:grid-cols-[.8fr_1.2fr] lg:gap-16">
          <Reveal>
            <H2 className="lg:!text-left">Lo que más nos preguntan</H2>
          </Reveal>
          <Reveal className="space-y-2.5">
            {FAQ.map(([q, a]) => (
              <details key={q} name="preguntas" className="group rounded-[20px] border border-[var(--gold-soft)] bg-[#110e0a] transition-colors open:border-[var(--gold-line)]">
                <summary className="flex items-center justify-between gap-4 p-5 text-[16px] font-semibold leading-snug">
                  {q}
                  <span aria-hidden className="text-[24px] font-light leading-none text-[var(--pk)] transition-transform duration-300 group-open:rotate-45">+</span>
                </summary>
                <p className="px-5 pb-5 text-[15px] leading-relaxed text-[var(--soft)]">{a}</p>
              </details>
            ))}
          </Reveal>
        </section>

        {/* CIERRE */}
        <section id="cierre" className="lx-tile !px-5 !py-14 text-center lg:!py-20">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_80%_at_50%_0%,rgba(212,170,85,.22),transparent_70%)]" />
          <div className="relative mx-auto max-w-2xl space-y-6">
            <h2 className="title-grad text-balance text-[42px] leading-[1] sm:text-[62px]">
              Tu próximo cliente está buscando turno <Gold>ahora mismo</Gold>
            </h2>
            <Suspense fallback={<Ctas o={null} center />}>
              <OfferCtas center />
            </Suspense>
            <p className="pt-4 font-display text-[23px] italic leading-snug text-[var(--soft)]">Invertir en tu negocio es invertir en vos.</p>
          </div>
        </section>
      </div>

      <Suspense fallback={null}>
        <SalesExtras />
      </Suspense>

      <footer className="border-t border-[var(--gold-soft)] px-5 py-8 text-center">
        <MatsBrand full className="mx-auto w-[170px]" />
        <p className="mt-4 text-[12.5px] text-[var(--soft)]">
          © {new Date().getFullYear()} Mats ·{" "}
          <Link href="/login" className="underline-offset-2 hover:underline">
            Ingresar a mi panel
          </Link>{" "}
          ·{" "}
          <Link href="/legal" className="underline-offset-2 hover:underline">
            Privacidad y condiciones
          </Link>
        </p>
      </footer>

      <Suspense fallback={null}>
        <Sticky />
      </Suspense>
    </main>
  );
}

function Checks({ items }: { items: string[] }) {
  return (
    <ul className="mt-6 space-y-2.5">
      {items.map((p) => (
        <li key={p} className="flex items-start gap-3 text-[15px] leading-snug">
          <span className="mt-0.5 shrink-0 text-[var(--pk)]">
            <IconCheck size={16} />
          </span>
          {p}
        </li>
      ))}
    </ul>
  );
}

async function Sticky() {
  return <StickyCta trial={(await matsOffer()).trial} />;
}

/** Promo emergente (si Maty la prendió) y avisos de compras reales recientes. */
async function SalesExtras() {
  const [promo, sales, meta, o] = await Promise.all([salesPromo(), recentSales(), planMeta(), matsOffer()]);
  const labels = Object.fromEntries(Object.entries(meta).map(([k, v]) => [k, v?.label || k]));
  const href = promo?.link || (promo?.to === "wa" ? (o.wa ? waLink(o.wa, `Hola, vi la promo «${promo?.title ?? ""}» de Multi Mats y quiero más info.`) : "#planes") : promo?.to || "#planes");
  return (
    <>
      {promo && (promo.title || promo.text) && <PromoPopup id={`ventas:${promo.v ?? ""}`} title={promo.title ?? ""} text={promo.text ?? ""} img={promo.img || undefined} cta={promo.cta} href={href} />}
      <RecentSales sales={sales} labels={labels} founder={o.fpct > 0 && o.left > 0 ? { pct: o.fpct, left: o.left } : null} />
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

async function OfferCtas({ center }: { center?: boolean }) {
  return <Ctas o={await matsOffer()} center={center} />;
}

// center: en PC queda centrado (cierre de la página). Sin center, alineado a la izquierda (portada). En celular es igual.
function Ctas({ o, center }: { o: Offer | null; center?: boolean }) {
  const trial = o?.trial ?? 15;
  return (
    <div className={`mx-auto max-w-md space-y-4 ${center ? "" : "lg:mx-0"}`}>
      <div className="grid gap-3 sm:grid-cols-[1.25fr_1fr]">
        <Link href="/empezar" className="btn btn-primary !min-h-[58px] whitespace-nowrap !rounded-2xl text-[16px]">
          Probar gratis {trial} días <IconArrow size={18} />
        </Link>
        <Link href="/demo" className="btn btn-outline !min-h-[58px] whitespace-nowrap !rounded-2xl text-[16px]">
          Probá reservar
        </Link>
      </div>
      <p className={`text-[14px] text-[var(--soft)] ${center ? "" : "lg:text-left"}`}>Sin tarjeta y sin comisión por venta.</p>
      {o?.wa && (
        <a href={waLink(o.wa, "Hola, quiero saber más de Multi Mats para mi negocio.")} target="_blank" rel="noopener" className={`mx-auto flex w-fit items-center gap-2 py-2 text-[14.5px] font-semibold text-[var(--pk)] underline-offset-4 hover:underline ${center ? "" : "lg:mx-0"}`}>
          <IconWhatsApp size={17} /> Hablar por WhatsApp
        </a>
      )}
    </div>
  );
}

const DEMOS = [
  { slug: "demo", name: "Mats Studio", rubro: "Cejas, pestañas y uñas", tags: ["Turnos con seña", "Productos", "Academia de pestañas"] },
  { slug: "aura-estetica", name: "Aura Estética", rubro: "Estética y belleza", tags: ["Turnos con seña", "Productos", "Cursos de colorimetría"] },
  { slug: "fox-barber", name: "Fox Barber Club", rubro: "Barbería", tags: ["Turnos por barbero", "Productos", "Curso de barbería"] },
  { slug: "clinica-vitalis", name: "Clínica Vitalis", rubro: "Clínica y odontología", tags: ["Turnos por especialista", "Productos", "Curso de RCP"] },
  { slug: "lingua-idiomas", name: "Lingua Idiomas", rubro: "Idiomas y clases", tags: ["Clases online", "Gift cards", "Campus de inglés"] },
  { slug: "bloom-yoga", name: "Bloom Yoga", rubro: "Yoga, pilates y bienestar", tags: ["Clases y pase libre", "Productos", "Profesorado de yoga"] },
];

/** Las tiendas demo: se pueden recorrer, reservar de prueba y ver su academia. */
function Demos() {
  return (
    <section id="demos" className="scroll-mt-6 space-y-6">
      <Reveal className="space-y-4">
        <H2>Así se va a ver tu negocio</H2>
        <Lead>Seis tiendas demo que funcionan de verdad. Entrá y probá cómo reserva tu cliente.</Lead>
      </Reveal>
      <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-6 lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0">
        {DEMOS.map((d) => (
          <div key={d.slug} className="w-[230px] shrink-0 snap-center space-y-5 lg:w-auto">
            <Link href={`/${d.slug}`} className="block transition hover:-translate-y-1">
              <Phone src={`/landing/demo/${d.slug}.webp`} alt={`Tienda demo ${d.name}`} made />
            </Link>
            <div className="space-y-2 pt-1 text-center">
              <p className="eyebrow !text-[10px] lg:truncate lg:!text-[12px] lg:!normal-case lg:!tracking-normal" title={d.rubro}>{d.rubro}</p>
              <b className="block font-display text-[21px] leading-tight">{d.name}</b>
              {/* Celular: etiquetas y dos botones. PC: igual que las demos de academias (una línea y un botón). */}
              <div className="flex flex-wrap justify-center gap-1.5 lg:hidden">
                {d.tags.map((t) => (
                  <span key={t} className="rounded-full border border-[var(--gold-soft)] px-2.5 py-0.5 text-[11px] text-[var(--soft)]">
                    {t}
                  </span>
                ))}
              </div>
              <p className="hidden truncate text-[12px] text-[var(--soft)] lg:block">{d.tags[0]}</p>
              <Link href={`/${d.slug}`} className="btn btn-primary !hidden !min-h-10 !rounded-xl !px-2 !text-[13px] lg:!flex">
                Ver tienda
              </Link>
              <div className="grid grid-cols-2 gap-2 pt-1 lg:hidden">
                <Link href={`/${d.slug}`} className="btn btn-primary !min-h-10 !rounded-xl !px-2 !text-[13px]">
                  Ver tienda
                </Link>
                <Link href={`/${d.slug}/academia`} className="btn btn-outline !min-h-10 !rounded-xl !px-2 !text-[13px]">
                  Ver academia
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Las academias de las mismas demos: cada una se recorre como la ve un estudiante. */
function AcademyDemos() {
  return (
    <section id="academias" className="scroll-mt-6 space-y-6">
      <Reveal className="space-y-4">
        <H2>Así se ve tu academia</H2>
        <Lead>Entrá a cada academia demo y mirá lo que ve quien se inscribe.</Lead>
      </Reveal>
      <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-6 lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0">
        {DEMOS.map((d) => (
          <div key={d.slug} className="w-[230px] shrink-0 snap-center space-y-5 lg:w-auto">
            <Link href={`/${d.slug}/academia`} className="block transition hover:-translate-y-1">
              <Phone src={`/landing/demo/aca-${d.slug}.webp`} alt={`Academia demo ${d.name}`} made />
            </Link>
            <div className="space-y-2 pt-1 text-center">
              <p className="eyebrow !text-[10px]">Academia</p>
              <b className="block font-display text-[21px] leading-tight">{d.name}</b>
              <p className="text-[12px] text-[var(--soft)]">{d.tags[2]}</p>
              <Link href={`/${d.slug}/academia`} className="btn btn-primary !min-h-10 !rounded-xl !px-2 !text-[13px]">
                Ver academia
              </Link>
            </div>
          </div>
        ))}
      </div>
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

const has = planHas;

async function Price() {
  const [o, meta, plans] = await Promise.all([matsOffer(), planMeta(), planDefaults()]);
  const list = Object.entries(meta)
    .filter(([, v]) => v?.label && Number(v.price) > 0)
    .sort((a, b) => (a[1].order ?? 9) - (b[1].order ?? 9));
  if (!list.length) return null;
  const all = SALE_GROUPS.flatMap((g) => g.keys.map(([k]) => k));
  // La prueba gratis va primero: no es un plan permanente, dura los días que diga el Panel maestro.
  const cards: [string, NonNullable<(typeof meta)[string]>][] = [["free", { label: "Gratis", hint: "Probá tu tienda con tu marca antes de pagar." }], ...list];
  return (
    <section id="planes" className="mx-auto max-w-6xl scroll-mt-8">
      <BillingProvider months={o.months}>
      <div className="space-y-9">
      <Reveal className="space-y-5">
        <H2>
          Un abono fijo. <span className="block lg:inline">Lo que cobrás es tuyo.</span>
        </H2>
        <Lead>Tienda, turnero, cobros, avisos y academia en un solo lugar, sin comisión por venta.</Lead>
        <BillingToggle />
      </Reveal>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([k, v], i) => {
          const free = k === "free";
          const top = k === "pro";
          const on = planList(k, plans);
          // Siempre sale de lo que está tildado en el Panel maestro → Planes; los textos propios se suman arriba.
          // Frases propias del Panel maestro (hasta 6) primero; los lugares libres se completan con lo tildado.
          const own = (v.bullets ?? []).filter(Boolean).slice(0, 6);
          const pts = [...new Set([...own, ...HIGHLIGHTS.filter(([f]) => on.includes(f)).map(([, t]) => t)])].slice(0, 6);
          const lim = free ? "" : planLimits(v, on.includes("academia"), false);
          const count = all.filter((f) => has(on, f)).length;
          return (
            <Reveal
              key={k}
              delay={(i % 3) * 90}
              className={`relative flex flex-col rounded-[28px] p-px ${top ? "bg-[linear-gradient(160deg,rgba(240,210,140,.9),rgba(212,170,85,.2)_45%,rgba(212,170,85,.6))]" : "bg-[var(--gold-soft)]"}`}
            >
              <div className={`flex flex-1 flex-col gap-4 rounded-[27px] p-5 lg:p-6 ${top ? "bg-[linear-gradient(180deg,#241b0d,#0d0b08_60%)]" : "bg-[linear-gradient(180deg,#15120d,#0a0908)]"}`}>
                <div className="space-y-2">
                  <div className="flex min-h-[32px] items-center justify-between gap-2">
                    <h3 className="font-display text-[29px] leading-none">{v.label}</h3>
                    {top && <span className="badge badge-gold !px-3 !py-1 !text-[11px]">Más elegido</span>}
                  </div>
                  <p className="text-[14.5px] leading-snug text-[var(--soft)] sm:min-h-[42px]">{v.hint}</p>
                </div>
                {free ? <FreeBuy trial={o.trial} /> : (
                <PlanBuy k={k} price={Number(v.price)} pros={Math.max(1, Number(v.pros) || 1)} proPrice={v.extra_off ? 0 : Number(v.pro_price) || 0} top={top} trial={o.trial} />
                )}
                <div>
                  <p className="text-[14.5px] font-semibold text-[var(--pk)]">{count} herramientas incluidas</p>
                  {lim && <p className="mt-1 text-[13px] leading-snug text-[var(--soft)]">{lim}</p>}
                </div>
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
            </Reveal>
          );
        })}
      </div>
      </div>
      </BillingProvider>
    </section>
  );
}

/** Precio y botón de la prueba gratis, con la misma altura que las tarjetas pagas. */
function FreeBuy({ trial }: { trial: number }) {
  return (
    <>
      <div>
        <b className="price block text-[40px] leading-none">$0</b>
        <span className="mt-1.5 block text-[13px] text-[var(--soft)]">por {trial} días, sin tarjeta</span>
        <span className="mt-1 block min-h-[36px] text-[12.5px] leading-snug text-[var(--soft)]">Al terminar elegís un plan. Si no seguís, se pausa sin borrar nada.</span>
      </div>
      <Link href="/empezar" className="btn btn-outline !min-h-[52px] !rounded-2xl text-[15px]">
        Empezar gratis
      </Link>
    </>
  );
}
