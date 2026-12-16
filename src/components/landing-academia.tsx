/* eslint-disable @next/next/no-img-element */
import Link from "@/components/link";
import { IconArrow, IconAward, IconCard, IconCheck, IconLock, IconMail, IconSpark, IconStore } from "@/components/icons";

/** Sección principal de la página de ventas: la academia online con campus propio. */

function Shot({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`relative rounded-[42px] border border-[var(--gold-line)] bg-[#050505] p-[9px] shadow-[0_40px_80px_-30px_rgba(0,0,0,.95),inset_0_1px_0_rgba(255,226,160,.18)] ${className}`}>
      <img src={src} alt={alt} loading="lazy" decoding="async" className="block aspect-[390/844] w-full rounded-[34px] object-cover object-top" />
    </div>
  );
}

const TOP: [typeof IconCheck, string, string][] = [
  [IconStore, "Con tu marca", "Tu logo y tus colores en cada pantalla."],
  [IconSpark, "Campus tipo plataforma", "Módulos, avance y «Seguir donde dejé»."],
  [IconCard, "Cobro automático", "Mercado Pago, seña o cuotas, en pesos."],
  [IconMail, "Acceso al instante", "Usuario, clave y comprobante por mail."],
  [IconAward, "Certificado PDF", "Con tu diseño y código para verificar."],
  [IconLock, "Contenido protegido", "Las clases solo las ve quien pagó."],
];

const VS: [string, string, string][] = [
  ["De cada venta te queda", "100%", "Desde 37%"],
  ["Cobrás en pesos en tu Mercado Pago", "Sí", "No o con intermediario"],
  ["Tu marca en todo el campus", "Completa", "La de la plataforma"],
  ["Tienda de turnos incluida", "Sí", "No"],
];

export function LandingAcademia() {
  const ga = (s: string) => <em className="bg-[image:var(--metal-text)] bg-clip-text text-transparent">{s}</em>;
  return (
    <section id="academia" className="relative scroll-mt-6 space-y-8 overflow-hidden rounded-[28px] border border-[var(--gold-line)] bg-[linear-gradient(170deg,#17130c,#080706_55%)] px-5 py-9 sm:px-10 lg:py-12">
      <div aria-hidden className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[radial-gradient(closest-side,rgba(212,170,85,.2),transparent)]" />

      <div className="relative grid items-center gap-8 lg:grid-cols-[1.15fr_.85fr]">
        <div className="space-y-5 text-center lg:text-left">
          <span className="tagc">Academia online con campus propio</span>
          <h2 className="title-grad text-[34px] leading-[1.05] sm:text-[50px]">
            Vendé tus cursos en {ga("tu propia escuela online")}
          </h2>
          <p className="mx-auto max-w-xl text-[16px] leading-relaxed text-[var(--soft)] lg:mx-0">
            Cobrás en pesos con tu Mercado Pago y cada estudiante entra solo a un campus con tu marca. Acceso, comprobante y certificado salen solos.
          </p>
          <div className="mx-auto flex max-w-md flex-col gap-3 sm:flex-row lg:mx-0">
            <Link href="/empezar?plan=academia" className="btn btn-primary flex-1 !min-h-[52px] whitespace-nowrap !rounded-2xl">
              Crear mi academia gratis <IconArrow size={18} />
            </Link>
            <Link href="/lingua-idiomas/academia" className="btn btn-outline flex-1 !min-h-[52px] !rounded-2xl lg:whitespace-nowrap">
              Ver una academia real
            </Link>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-[250px]">
          <div aria-hidden className="absolute -inset-8 rounded-full bg-[radial-gradient(closest-side,rgba(212,170,85,.2),transparent)]" />
          <Shot src="/landing/demo/campus.webp" alt="Campus de la academia demo Lingua Idiomas" className="relative" />
        </div>
      </div>

      <div className="relative grid grid-cols-2 gap-2.5 lg:grid-cols-3">
        {TOP.map(([Icon, t, d]) => (
          <div key={t} className="card-soft flex flex-col gap-1.5 !rounded-2xl p-3.5 sm:flex-row sm:gap-3 sm:p-4">
            <span className="icn h-9 w-9 shrink-0">
              <Icon size={18} />
            </span>
            <span>
              <b className="block text-[14.5px] leading-tight">{t}</b>
              <span className="mt-1 block text-[12.5px] leading-snug text-[var(--soft)] sm:text-[13.5px]">{d}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="relative mx-auto max-w-3xl space-y-3">
        <div className="card overflow-hidden !rounded-2xl">
          <table className="w-full text-left text-[13.5px] sm:text-[14px]">
            <thead>
              <tr className="border-b border-[var(--gold-soft)] text-[10.5px] uppercase tracking-[.14em]">
                <th className="p-3 sm:p-4" />
                <th className="bg-[rgba(212,170,85,.1)] p-3 font-semibold text-[var(--pk)] sm:p-4">Multi Mats</th>
                <th className="p-3 font-medium text-[var(--soft)] sm:p-4">Plataformas de cursos</th>
              </tr>
            </thead>
            <tbody>
              {VS.map(([k, a, b]) => (
                <tr key={k} className="border-b border-[var(--hair)] last:border-0">
                  <td className="p-3 sm:p-4">{k}</td>
                  <td className="bg-[rgba(212,170,85,.1)] p-3 font-semibold sm:p-4">{a}</td>
                  <td className="p-3 text-[var(--soft)] sm:p-4">{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-center text-[14.5px] leading-relaxed sm:text-[16px]">
          Vendés <b>20 cursos de $100.000</b>: en un marketplace te pueden quedar <b className="text-[var(--soft)]">$740.000</b>. Con Multi Mats cobrás los <b className="text-[var(--pk)]">$2.000.000</b>.
        </p>
      </div>
    </section>
  );
}
