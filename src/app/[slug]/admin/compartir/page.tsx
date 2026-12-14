import Loading from "@/app/[slug]/admin/loading";
import { headers } from "next/headers";
import { Suspense } from "react";
import { NoAccess } from "@/components/form";
import { QrCode } from "@/components/qr";
import { requireMember } from "@/lib/admin";
import { ShareTools } from "./share-tools";
import { PrintButton } from "./print-button";

export const metadata = { title: "Compartir mi tienda" };

export default function Page({ params }: PageProps<"/[slug]/admin/compartir">) {
  return (
    <Suspense fallback={<Loading />}>
      <Compartir params={params} />
    </Suspense>
  );
}

async function Compartir({ params }: Pick<PageProps<"/[slug]/admin/compartir">, "params">) {
  const { slug } = await params;
  const { biz, member } = await requireMember(slug);
  if (!member) return <NoAccess />;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "mats-multi.multimats.workers.dev";
  const proto = host.startsWith("localhost") ? "http" : "https";
  const url = `${proto}://${host}/${slug}`;
  const texts = [
    { icon: "ig" as const, label: "Para la bio de Instagram", text: `✨ Reservá tu turno online 24 h\n👇 ${url}` },
    {
      icon: "wa" as const,
      label: "Para WhatsApp y estados",
      text: `¡Hola! 💖 Ya podés reservar tu turno en ${biz.name} desde el celular, cuando quieras, sin esperar respuesta:\n${url}\nElegís el servicio, el día y el horario, y listo ✨`,
    },
    { label: "📌 Para una historia o posteo", text: `📅 ¡Turnos online en ${biz.name}!\nEntrá al link de la bio y reservá en 1 minuto.\nPagás la seña y tu lugar queda guardado ✅` },
  ];

  return (
    <section className="space-y-4">
      <h1 className="title-grad text-3xl">Compartir mi tienda</h1>
      <p className="muted text-sm">Poné tu link en Instagram y WhatsApp, e imprimí el QR para el mostrador: los clientes lo escanean y reservan sin escribirte.</p>

      <div id="qr-print" className="card space-y-3 p-5 text-center">
        <p className="eyebrow">Escaneá y reservá tu turno</p>
        <div className="mx-auto w-56 rounded-xl bg-white p-2">
          <QrCode value={url} className="block h-auto w-full" />
        </div>
        <b className="block text-[17px]">{biz.name}</b>
        <span className="block break-all text-[12.5px] text-[var(--soft)]">{url}</span>
      </div>
      <PrintButton slug={slug} url={url} name={biz.name} />
      <p className="muted -mt-2 text-center text-[12.5px]">La descarga es una imagen tamaño hoja A4: la podés imprimir en cualquier lado o mandar por WhatsApp.</p>

      <ShareTools slug={slug} url={url} texts={texts} />

      <div className="card space-y-3 p-4">
        <h2 className="font-head text-[17px] font-bold">Dónde poner tu link (2 minutos cada uno)</h2>
        {GUIDES.map((g) => (
          <details key={g.title} className="rounded-xl border border-[var(--hair)] px-3 py-2.5">
            <summary className="cursor-pointer text-[14.5px] font-semibold">{g.title}</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13.5px] text-[var(--soft)]">
              {g.steps.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
          </details>
        ))}
      </div>

      <div className="card space-y-2 p-4">
        <h2 className="font-head text-[17px] font-bold">Probá tu tienda como cliente</h2>
        <p className="text-[13.5px] text-[var(--soft)]">
          Antes de compartirla, hacé una reserva de prueba con tu nombre: vas a ver exactamente lo que ve tu cliente, el mail de confirmación y cómo te llega el aviso. Después la cancelás desde Turnos.
        </p>
        <a href={`/${slug}`} target="_blank" rel="noopener" className="btn btn-primary">
          Abrir mi tienda y reservar
        </a>
      </div>
    </section>
  );
}

const GUIDES: { title: string; steps: string[] }[] = [
  {
    title: "Instagram: link en la bio",
    steps: [
      "Abrí Instagram, andá a tu perfil y tocá «Editar perfil».",
      "Tocá «Enlaces» y después «Agregar enlace externo».",
      "Pegá el link de tu tienda y en el título poné «Reservá tu turno».",
      "Guardá. Copiá arriba el texto «Para la bio de Instagram» y pegalo en tu presentación.",
    ],
  },
  {
    title: "Google: botón de reservas en tu ficha",
    steps: [
      "Buscá el nombre de tu negocio en Google con la cuenta con la que lo administrás.",
      "Tocá «Editar perfil» y entrá a la parte de contacto o reservas.",
      "En «Vínculos de citas» (o «Reservas») pegá el link de tu tienda.",
      "Guardá. Google lo revisa y en unos días aparece el botón en tu ficha y en Maps.",
    ],
  },
  {
    title: "WhatsApp Business: link en el perfil",
    steps: [
      "Abrí WhatsApp Business y entrá a «Herramientas para la empresa» → «Perfil de empresa».",
      "En «Sitio web» pegá el link de tu tienda.",
      "En «Mensaje de bienvenida» y «Respuestas rápidas» sumá: «Reservá tu turno acá» con el link.",
    ],
  },
];
