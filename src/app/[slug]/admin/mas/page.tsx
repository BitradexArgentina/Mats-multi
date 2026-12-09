import Loading from "@/app/[slug]/admin/loading";
import Link from "next/link";
import { Suspense } from "react";
import { NoAccess } from "@/components/form";
import { requireMember } from "@/lib/admin";
import { hasFeature } from "@/lib/features";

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
    {
      href: `${base}/promos`,
      icon: "🎁",
      title: "Promos",
      text: "Fidelidad, cupones y gift cards",
      show: can("promos") && ["fidelidad", "cupones", "giftcards"].some((k) => hasFeature(biz, k as "cupones")),
    },
    { href: `${base}/giftcards`, icon: "🎀", title: "Gift cards", text: "Confirmar pagos, enviar, imprimir y descontar", show: can("promos") && hasFeature(biz, "giftcards") },
    { href: `/${slug}/academia#/panel`, icon: "🎓", title: "Academia", text: "Cursos, alumnas, pagos y campus", show: owner && hasFeature(biz, "academia") },
    { href: `${base}/cobros`, icon: "💳", title: "Cobros", text: "Alias, CBU y Mercado Pago", show: owner },
    { href: `${base}/marca`, icon: "🎨", title: "Marca y diseño", text: "Logo, banner, colores, letras y textos", show: owner },
    {
      href: `${base}/vidriera`,
      icon: "🖼️",
      title: "Vidriera",
      text: "Trabajos, página del studio y promo emergente",
      show: owner && ["trabajos", "studio", "promo"].some((k) => hasFeature(biz, k as "promo")),
    },
    { href: `${base}/cuenta`, icon: "👤", title: "Cuenta y equipo", text: "Contraseña, invitados y permisos", show: owner },
    { href: `${base}/backup`, icon: "💾", title: "Copia de seguridad", text: "Descargá todos tus datos", show: owner && hasFeature(biz, "backups") },
    { href: `/${slug}`, icon: "🏪", title: "Ver mi tienda", text: "Así la ven tus clientas", show: true },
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
            return t.href.endsWith("/backup") || t.href.includes("/academia") ? (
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
