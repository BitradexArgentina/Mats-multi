import Link from "next/link";
import { BottomNav, type NavIcon } from "@/components/bottom-nav";
import { MatsBrand } from "@/components/mats-brand";
import { daysLeft, hasFeature, isLive } from "@/lib/features";
import { requireMember, type Perm } from "@/lib/admin";
import { getBusiness, matsOffer, panelColor } from "@/lib/business";
import { AbonoPay } from "@/components/abono-pay";
import { formatPrice } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: LayoutProps<"/[slug]/admin">) {
  const { slug } = await params;
  return { manifest: `/${slug}/admin/manifest`, appleWebApp: { capable: true, title: "Panel", statusBarStyle: "black-translucent" as const } };
}

// Menú corto: lo de todos los días abajo; el resto adentro de «Más».
const TABS: [string, string, NavIcon][] = [
  ["", "Inicio", "home"],
  ["/agenda", "Turnos", "cal"],
  ["/catalogo", "Servicios", "list"],
  ["/clientas", "Clientas", "people"],
  ["/mas", "Más", "more"],
];
const MORE = ["/promos", "/cobros", "/marca", "/vidriera", "/cuenta", "/compartir", "/backup"];

export default async function AdminLayout({
  children,
  params,
}: LayoutProps<"/[slug]/admin">) {
  const biz = await getBusiness((await params).slug);
  return (
    <div className="repaint space-y-5 pb-28" style={{ "--brand": panelColor(biz) } as React.CSSProperties}>
      <AdminNav params={params} />
      {children}
    </div>
  );
}

async function AdminNav({
  params,
}: {
  params: LayoutProps<"/[slug]/admin">["params"];
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const [{ data: master }, biz, { can, owner }, offer] = await Promise.all([supabase.rpc("is_platform_admin"), getBusiness(slug), requireMember(slug), matsOffer()]);
  const pay = owner && offer.mp && offer.price ? <AbonoPay slug={slug} label={`Pagar ${formatPrice(offer.price, "ARS")} con Mercado Pago`} /> : null;
  const left = daysLeft(biz);
  const NEED: Record<string, Perm> = { "/agenda": "turnos", "/clientas": "clientas", "/catalogo": "servicios", "/promos": "promos" };
  return (
    <>
      <div className="flex items-center justify-between pt-4">
        <MatsBrand link className="w-24" />
        {master ? (
          <Link href="/plataforma" className="chip !h-9 text-sm">
            Panel maestro
          </Link>
        ) : (
          <span className="eyebrow">Panel del negocio</span>
        )}
      </div>
      {biz && !isLive(biz) && (
        <div className="card mt-3 border-red-400/40 p-3 text-sm text-red-200">
          Tu tienda está <b>pausada</b>: los clientes ven &quot;no disponible
          por el momento&quot;. Tus datos están guardados. Escribile a Mats para
          renovar y se vuelve a ver al instante.
          {pay && <div className="mt-2">{pay}</div>}
        </div>
      )}
      {biz && isLive(biz) && left != null && left <= 5 && (
        <div className="card mt-3 p-3 text-sm">
          Tu plan vence en{" "}
          <b className="brand">
            {left} {left === 1 ? "día" : "días"}
          </b>
          . {pay ? "Renová con un toque y se suman los días solos:" : "Escribile a Mats para renovar."}
          {pay && <div className="mt-2">{pay}</div>}
        </div>
      )}
      <BottomNav
        color={panelColor(biz)}
        items={TABS.filter(
          ([path]) =>
            (!NEED[path] || can(NEED[path])) &&
            (path !== "/clientas" || (biz && hasFeature(biz, "clientes"))),
        ).map(([path, label, icon]) => ({
          href: `/${slug}/admin${path}`,
          label,
          icon,
          exact: path === "",
          also: path === "/mas" ? MORE.map((m) => `/${slug}/admin${m}`) : undefined,
        }))}
      />
    </>
  );
}
