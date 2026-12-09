/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { IconArrow, IconAward, IconCal, IconCard, IconCheck, IconCoins, IconDoc, IconLock, IconMail, IconShare, IconSpark, IconStar, IconStore, IconUser } from "@/components/icons";

/** Sección principal de la página de ventas: la academia online con campus propio. */

const ALL: [typeof IconCheck, string, string][] = [
  [IconStore, "Tu academia con tu marca", "Tu logo, tus colores y tu nombre en cada pantalla. Tus alumnos nunca ven otra marca."],
  [IconSpark, "Campus tipo plataforma", "Mis cursos, módulos con clases numeradas, barra de avance y «Seguir donde dejé»."],
  [IconDoc, "Clases y materiales", "Videos de YouTube privados, apuntes en PDF y links de descarga en cada curso."],
  [IconAward, "Examen y certificado", "Examen final y certificado PDF profesional con nombre, curso y tu academia. Con tu diseño o el nuestro."],
  [IconCoins, "Seña, cuotas o total", "Vos elegís cómo cobrar cada curso y con qué pago se habilita el campus."],
  [IconCard, "Mercado Pago automático", "La alumna paga y entra sola al campus. Sin que revises transferencias."],
  [IconMail, "Accesos por mail al instante", "Usuario, clave y comprobante de cada pago con tu marca, en segundos."],
  [IconLock, "Contenido protegido", "Las clases solo las ve quien pagó. Cada alumno con su usuario y clave."],
  [IconUser, "Alumnos bajo control", "Aprobá pagos, cambiá claves, expulsá o volvé a habilitar con un toque."],
  [IconCal, "Clases en vivo", "Sumá encuentros por Zoom y avisá a todo el curso desde el panel."],
  [IconShare, "Comunidad del curso", "Un botón al grupo de WhatsApp o Telegram de cada curso, solo para alumnos."],
  [IconStar, "Cupones y referidos", "Descuentos por código y alumnos que te traen alumnos."],
];

const STEPS = [
  ["Elige el curso", "Desde tu tienda o tu link de academia, con temario, precio y cuotas."],
  ["Paga como quiere", "Mercado Pago, transferencia, seña o cuotas. El comprobante le llega por mail."],
  ["Recibe su acceso", "Usuario y clave en su correo al instante, listo para entrar."],
  ["Estudia y se certifica", "Avanza a su ritmo, rinde el examen y descarga su certificado."],
];

// Datos públicos de las plataformas más usadas (diciembre 2026).
const COLS = ["Multi Mats", "Marketplaces de cursos", "Plataformas de productos digitales", "Plataformas de cursos en dólares"];
const ROWS: [string, string, string, string, string][] = [
  ["De cada venta te queda", "100%", "Desde 37%", "Alrededor de 90%", "Entre 95% y 100%"],
  ["Cobrás en pesos con tu Mercado Pago", "Sí, directo a tu cuenta", "No", "Con intermediario y retiros", "No, en dólares"],
  ["Abono mensual", "Fijo en pesos", "Sin abono", "Sin abono", "De US$39 a US$179"],
  ["Seña y cuotas a tu manera", "Sí", "No", "Limitado", "Limitado"],
  ["Tu marca en todo el campus", "Completa", "La de la plataforma", "Parcial", "Sí"],
  ["El precio lo decidís vos", "Siempre", "La plataforma aplica descuentos", "Sí", "Sí"],
  ["Certificado con tu diseño", "Sí, en PDF", "Genérico", "Limitado", "Según el plan"],
  ["Tienda de turnos incluida", "Sí", "No", "No", "No"],
  ["Soporte en español por WhatsApp", "Sí", "Por ticket", "Por ticket", "En inglés"],
];

function Shot({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`relative rounded-[42px] border border-[var(--gold-line)] bg-[#050505] p-[9px] shadow-[0_40px_80px_-30px_rgba(0,0,0,.95),inset_0_1px_0_rgba(255,226,160,.18)] ${className}`}>
      <img src={src} alt={alt} className="block aspect-[390/844] w-full rounded-[34px] object-cover object-top" />
    </div>
  );
}

export function LandingAcademia() {
  const ga = (s: string) => <em className="bg-[image:var(--metal-text)] bg-clip-text text-transparent">{s}</em>;
  return (
    <section id="academia" className="relative scroll-mt-6 space-y-20 overflow-hidden rounded-[32px] border border-[var(--gold-line)] bg-[linear-gradient(170deg,#17130c,#080706_55%)] px-5 py-16 sm:px-12 lg:py-20">
      <div aria-hidden className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[radial-gradient(closest-side,rgba(212,170,85,.2),transparent)]" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-32 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(closest-side,rgba(212,170,85,.12),transparent)]" />

      {/* Apertura */}
      <div className="relative grid items-center gap-12 lg:grid-cols-[1.15fr_.85fr]">
        <div className="space-y-6 text-center lg:text-left">
          <span className="tagc">Academia online con campus propio</span>
          <h2 className="title-grad text-[38px] leading-[1.04] sm:text-[56px]">
            Convertí lo que sabés en {ga("tu propia escuela online")}
          </h2>
          <p className="mx-auto max-w-xl text-[17px] leading-relaxed text-[var(--soft)] lg:mx-0">
            Vendé cursos, cobrá en pesos con tu Mercado Pago y dale a cada alumno un campus profesional con tu marca. El acceso, los comprobantes y el certificado salen solos. Vos solo enseñás.
          </p>
          <div className="mx-auto grid max-w-md grid-cols-3 gap-3 lg:mx-0">
            {[
              ["100%", "de cada venta"],
              ["0", "comisiones"],
              ["24 h", "vendiendo"],
            ].map(([n, t]) => (
              <div key={t} className="card-soft !rounded-2xl px-2 py-3 text-center">
                <b className="price block text-[26px] leading-none sm:text-[30px]">{n}</b>
                <span className="mt-1 block text-[11.5px] uppercase tracking-[.12em] text-[var(--soft)]">{t}</span>
              </div>
            ))}
          </div>
          <div className="mx-auto flex max-w-md flex-col gap-3 sm:flex-row lg:mx-0">
            <Link href="/empezar?plan=academia" className="btn btn-primary flex-1 !min-h-[54px] whitespace-nowrap !rounded-2xl">
              Crear mi academia gratis <IconArrow size={18} />
            </Link>
            <Link href="/demo/academia" className="btn btn-outline flex-1 !min-h-[54px] !rounded-2xl">
              Ver una academia real
            </Link>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-[300px]">
          <div aria-hidden className="absolute -inset-10 rounded-full bg-[radial-gradient(closest-side,rgba(212,170,85,.2),transparent)]" />
          <Shot src="/landing/campus-cel.jpg" alt="Campus del alumno en el celular" className="relative" />
        </div>
      </div>

      {/* Campus en computadora */}
      <div className="relative space-y-8">
        <div className="space-y-4 text-center">
          <p className="eyebrow">El campus de tus alumnos</p>
          <h3 className="title-grad text-[32px] leading-[1.08] sm:text-[44px]">Se siente como una {ga("plataforma internacional")}</h3>
          <p className="mx-auto max-w-2xl text-[16px] leading-relaxed text-[var(--soft)]">
            Clases ordenadas por módulos, avance guardado, materiales, pagos y certificado en un solo lugar. Funciona en el celular, la tablet y la computadora, y se instala como app.
          </p>
        </div>
        <div className="mx-auto max-w-5xl overflow-hidden rounded-[22px] border border-[var(--gold-line)] bg-[#050505] p-2 shadow-[0_50px_90px_-40px_rgba(0,0,0,.95)]">
          <div className="flex items-center gap-1.5 px-3 py-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#3a3328]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#3a3328]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#3a3328]" />
          </div>
          <img src="/landing/campus-pc.jpg" alt="Campus del alumno en la computadora" className="block w-full rounded-[14px]" loading="lazy" />
        </div>
      </div>

      {/* Todo lo que trae */}
      <div className="relative space-y-8">
        <div className="space-y-4 text-center">
          <p className="eyebrow">Todo incluido</p>
          <h3 className="title-grad text-[32px] leading-[1.08] sm:text-[44px]">Todo lo que necesita una escuela {ga("de verdad")}</h3>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ALL.map(([Icon, t, d]) => (
            <div key={t} className="card lift flex gap-4 !rounded-2xl p-5">
              <span className="icn h-11 w-11 shrink-0">
                <Icon size={21} />
              </span>
              <span>
                <b className="block text-[16px] leading-tight">{t}</b>
                <span className="mt-1.5 block text-[14px] leading-snug text-[var(--soft)]">{d}</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Certificado */}
      <div className="relative grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="space-y-5 text-center lg:text-left">
          <p className="eyebrow">Certificado profesional</p>
          <h3 className="title-grad text-[32px] leading-[1.08] sm:text-[44px]">Un certificado que {ga("da orgullo mostrar")}</h3>
          <p className="text-[16px] leading-relaxed text-[var(--soft)]">
            Con el nombre y apellido del alumno, el curso, sus detalles y tu academia. Vos lo aprobás desde el panel y el alumno lo descarga en PDF con un toque. Cada uno lleva un código para verificarlo.
          </p>
          <ul className="mx-auto max-w-sm space-y-2.5 text-left lg:mx-0">
            {["Diseño de lujo incluido, o subí el tuyo", "Te damos las medidas exactas para tu diseño", "Aprobación manual o automática al terminar"].map((p) => (
              <li key={p} className="flex items-center gap-3 text-[15px]">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[var(--gold-line)] text-[var(--pk)]">
                  <IconCheck size={13} />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative">
          <div aria-hidden className="absolute -inset-6 rounded-[40px] bg-[radial-gradient(closest-side,rgba(212,170,85,.18),transparent)]" />
          <img src="/landing/certificado.jpg" alt="Certificado de finalización" loading="lazy" className="relative block w-full rotate-[-1.5deg] rounded-xl shadow-[0_40px_80px_-30px_rgba(0,0,0,.95)]" />
        </div>
      </div>

      {/* Cómo compra el alumno */}
      <div className="relative space-y-8">
        <div className="space-y-4 text-center">
          <p className="eyebrow">Automático de punta a punta</p>
          <h3 className="title-grad text-[32px] leading-[1.08] sm:text-[44px]">Así compra tu alumno, {ga("sin que hagas nada")}</h3>
        </div>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="card relative overflow-hidden !rounded-2xl p-5">
              <span aria-hidden className="price absolute -right-1 -top-4 text-[86px] leading-none opacity-15">
                {i + 1}
              </span>
              <b className="block font-display text-[24px] font-semibold">{t}</b>
              <span className="mt-1 block text-[14px] leading-snug text-[var(--soft)]">{d}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* Comparación */}
      <div className="relative space-y-8">
        <div className="space-y-4 text-center">
          <p className="eyebrow">La comparación</p>
          <h3 className="title-grad text-[32px] leading-[1.08] sm:text-[44px]">Frente a las plataformas {ga("más usadas")}</h3>
          <p className="mx-auto max-w-2xl text-[16px] leading-relaxed text-[var(--soft)]">
            Las grandes plataformas de cursos del mundo y de Argentina se quedan con parte de cada venta, cobran en dólares o ponen su marca por encima de la tuya. Con Multi Mats, la escuela es tuya.
          </p>
        </div>
        {/* Celular: una tarjeta por punto. */}
        <ul className="space-y-3 sm:hidden">
          {ROWS.map(([k, mm, ...o]) => (
            <li key={k} className="card overflow-hidden !rounded-2xl">
              <div className="flex items-center justify-between gap-3 border-b border-[var(--hair)] bg-[rgba(212,170,85,.1)] px-4 py-3">
                <b className="text-[14.5px] leading-snug">{k}</b>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-[14px] font-semibold text-[var(--pk)]">
                  <IconCheck size={14} /> {mm}
                </span>
              </div>
              <dl className="space-y-1.5 px-4 py-3 text-[13px]">
                {o.map((x, i) => (
                  <div key={i} className="flex justify-between gap-3">
                    <dt className="text-[var(--soft)]">{COLS[i + 1]}</dt>
                    <dd className="text-right">{x}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto pb-2 sm:block">
          <table className="card w-full min-w-[720px] overflow-hidden !rounded-2xl text-left text-[14px]">
            <thead>
              <tr className="border-b border-[var(--gold-soft)] text-[11px] uppercase tracking-[.14em]">
                <th className="p-4" />
                {COLS.map((c, i) => (
                  <th key={c} className={`p-4 align-bottom ${i ? "font-medium text-[var(--soft)]" : "bg-[rgba(212,170,85,.1)] font-semibold text-[var(--pk)]"}`}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([k, ...v]) => (
                <tr key={k} className="border-b border-[var(--hair)] last:border-0">
                  <td className="p-4 font-medium">{k}</td>
                  {v.map((x, i) => (
                    <td key={i} className={`p-4 ${i ? "text-[var(--soft)]" : "bg-[rgba(212,170,85,.1)] font-semibold"}`}>
                      {i ? (
                        x
                      ) : (
                        <span className="inline-flex items-center gap-2">
                          <span className="text-[var(--pk)]">
                            <IconCheck size={15} />
                          </span>
                          {x}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-center text-[12px] text-[var(--soft)]">Según las condiciones públicas de las plataformas más usadas, diciembre de 2026. Pueden cambiar.</p>
        <div className="card mx-auto max-w-3xl space-y-3 !rounded-2xl p-6 text-center sm:p-8">
          <p className="eyebrow">Hagamos la cuenta</p>
          <p className="text-[17px] leading-relaxed sm:text-[19px]">
            Si vendés <b>20 cursos de $100.000</b>, en un marketplace de cursos podés quedarte con apenas <b className="text-[var(--soft)]">$740.000</b>. Con Multi Mats cobrás los <b className="text-[var(--pk)]">$2.000.000</b> completos en tu cuenta.
          </p>
        </div>
      </div>

      {/* Cierre */}
      <div className="relative mx-auto max-w-2xl space-y-6 text-center">
        <h3 className="title-grad text-[32px] leading-[1.08] sm:text-[44px]">Tu academia puede estar vendiendo {ga("esta semana")}</h3>
        <p className="text-[16px] text-[var(--soft)]">Se vende sola o junto con tu tienda de turnos. Probala gratis, sin tarjeta.</p>
        <div className="mx-auto flex max-w-md flex-col gap-3 sm:flex-row">
          <Link href="/empezar?plan=academia" className="btn btn-primary flex-1 !min-h-[54px] whitespace-nowrap !rounded-2xl">
            Crear mi academia gratis <IconArrow size={18} />
          </Link>
          <Link href="/demo/academia" className="btn btn-outline flex-1 !min-h-[54px] !rounded-2xl">
            Ver una academia real
          </Link>
        </div>
      </div>
    </section>
  );
}
