import Loading from "@/app/[slug]/admin/loading";
import Link from "next/link";
import { Suspense } from "react";
import { NoAccess } from "@/components/form";
import { requireMember } from "@/lib/admin";
import { hasFeature } from "@/lib/features";
import { betaOn } from "@/lib/beta";

export const metadata = { title: "Más" };

export default function Page({ params }: PageProps<"/[slug]/admin/mas">) {
  return (
    <Suspense fallback={<Loading />}>
      <Mas params={params} />
    </Suspense>
  );
}

async function Mas({ params }: Pick<PageProps<"/[slug]/admin/mas">, "params">) {
  const { slug } = await params;
  const { biz, member, owner, can } = await requireMember(slug);
  if (!member) return <NoAccess />;
  const base = `/${slug}/admin`;
  const tiles: { href: string; icon: string; title: string; text: string; show: boolean }[] = [
    { href: `${base}/compartir`, icon: "📲", title: "Compartir mi tienda", text: "QR para el local, link y textos para Instagram", show: true },
    { href: `${base}/empezar`, icon: "🚀", title: "Armar mi tienda paso a paso", text: "Rubro, logo, precios, horarios y cobro en 30 minutos", show: owner },
    { href: `${base}/guia`, icon: "🧭", title: "Seguí mejorando tu tienda", text: "Guía corta de lo que más ayuda a vender, según tu plan", show: owner },
    { href: `${base}/academia-programa`, icon: "🎓", title: "Curso desde el programa", text: "Subí el programa y armamos el curso completo", show: owner && betaOn(slug) && hasFeature(biz, "academia") },
    { href: `${base}/armado`, icon: "🎁", title: "Que me armen la tienda", text: "Mandá tu lista y tus fotos: te la entregamos lista", show: owner },
    {
      href: `${base}/promos`,
      icon: "🎁",
      title: "Promos",
      text: "Tarjeta de fidelidad y cupones",
      show: can("promos") && ["fidelidad", "cupones", "giftcards"].some((k) => hasFeature(biz, k as "cupones")),
    },
    { href: `${base}/resenas`, icon: "⭐", title: "Reseñas", text: "Lo que opinan tus clientes después de cada turno", show: owner || can("promos") },
    { href: `${base}/giftcards`, icon: "🎀", title: "Gift cards", text: "Confirmar pagos, enviar, imprimir y descontar", show: can("promos") && hasFeature(biz, "giftcards") },
    { href: `${base}/cobros`, icon: "💳", title: "Cómo te pagan", text: "Alias, CBU y Mercado Pago para recibir señas y pagos", show: owner },
    { href: `${base}/marca`, icon: "🎨", title: "Mi tienda", text: "Logo, fotos, colores, textos, carrusel y promos", show: owner },
    { href: `${base}/cuenta`, icon: "👤", title: "Cuenta y equipo", text: "Contraseña, invitados y permisos", show: owner },
    { href: `${base}/backup`, icon: "💾", title: "Copia de seguridad", text: "Tus datos ordenados, para leer, imprimir o guardar", show: owner && hasFeature(biz, "backups") },
  ];
  return (
    <section className="space-y-4">
      <h1 className="title-grad text-3xl">Más opciones</h1>
      <div className="grid grid-cols-2 gap-2.5">
        {tiles
          .filter((t) => t.show)
          .map((t) => {
            const body = (
              <>
                <span className="text-[26px] leading-none">{t.icon}</span>
                <b className="text-[14.5px] leading-tight">{t.title}</b>
                <span className="text-[12px] leading-snug text-[var(--soft)]">{t.text}</span>
              </>
            );
            const cls = "card flex min-h-[112px] flex-col gap-1.5 !rounded-xl p-3.5 transition hover:brightness-125";
            // La copia de seguridad es una descarga y la academia es una página aparte: links comunes.
            return t.href.includes("/academia") ? (
              <a key={t.href} href={t.href} className={cls}>
                {body}
              </a>
            ) : (
              <Link key={t.href} href={t.href} className={cls}>
                {body}
              </Link>
            );
          })}
      </div>
    </section>
  );
}
