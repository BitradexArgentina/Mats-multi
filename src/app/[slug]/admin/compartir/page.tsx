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
      <p className="muted text-sm">Poné tu link en Instagram y WhatsApp, e imprimí el QR para el mostrador: los clientes lo escanean y reservan solas.</p>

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
    </section>
  );
}
