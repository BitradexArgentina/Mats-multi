import Link from "@/components/link";
import { Suspense } from "react";
import { getBusiness } from "@/lib/business";

export const metadata = { title: "Términos y condiciones" };

export default function Page({ params }: PageProps<"/[slug]/terminos">) {
  return (
    <Suspense fallback={<p className="muted py-6 text-sm">Cargando…</p>}>
      <Terms params={params} />
    </Suspense>
  );
}

async function Terms({ params }: Pick<PageProps<"/[slug]/terminos">, "params">) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  const pol = biz.brand.studio?.policies?.trim();
  const items: [string, string][] = [
    ["Reservas", `Al reservar un turno en ${biz.name} aceptás estas condiciones. El turno queda confirmado cuando el negocio verifica el pago de la seña o del total, según corresponda.`],
    ["Seña y cancelaciones", "La seña asegura tu horario. Podés cambiar o cancelar tu turno desde el link de tu reserva dentro del plazo que fije el negocio. Fuera de ese plazo la seña puede no ser reintegrable."],
    ["Puntualidad", "Te pedimos llegar a horario. Las demoras pueden acortar el servicio o requerir reprogramar el turno."],
    ["Datos personales", "Tus datos (nombre, teléfono y email) se usan solo para gestionar tu reserva y comunicarte novedades de tu turno. No se venden ni se comparten con terceros."],
    ["Pagos", "Los pagos se hacen directamente al negocio por transferencia o Mercado Pago. Multi Mats es la plataforma tecnológica y no recibe ni administra el dinero."],
    ["Plataforma", "Esta tienda funciona sobre Multi Mats. El contenido, precios y servicios son responsabilidad de cada negocio."],
  ];
  return (
    <article className="space-y-5 py-6">
      <h1 className="title-grad text-[30px] leading-tight">Términos y condiciones</h1>
      {pol && (
        <section className="card space-y-1 p-4">
          <h2 className="font-head text-[17px] font-bold">Políticas de {biz.name}</h2>
          <p className="whitespace-pre-line text-[14px] text-[var(--soft)]">{pol}</p>
        </section>
      )}
      {items.map(([t, d]) => (
        <section key={t} className="space-y-1">
          <h2 className="font-head text-[16px] font-bold">{t}</h2>
          <p className="text-[14px] text-[var(--soft)]">{d}</p>
        </section>
      ))}
      <p className="text-[13px] text-[var(--soft)]">
        Más detalle sobre tus datos en la{" "}
        <Link href="/legal#privacidad" className="text-[var(--pk)] underline-offset-2 hover:underline">
          política de privacidad de Multi Mats
        </Link>
        .
      </p>
    </article>
  );
}
