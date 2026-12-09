import { academiaOn } from "@/lib/academia";
import Link from "next/link";
import { BottomNav, type NavIcon } from "@/components/bottom-nav";
import { MatsBrand } from "@/components/mats-brand";
import { daysLeft, hasFeature, isLive } from "@/lib/features";
import { requireMember, type Perm } from "@/lib/admin";
import { getBusiness, matsOffer, panelColor } from "@/lib/business";
import { PlanOffer } from "@/components/plan-offer";
import { LogoutButton } from "@/components/logout-button";
import { waLink } from "@/lib/whatsapp";
import type { Business } from "@/types/db";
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
  const NEED: Record<string, Perm> = { "/agenda": "turnos", "/clientas": "clientas", "/catalogo": "servicios", "/promos": "promos" };
  return (
    <>
      <div className="flex items-center justify-between pt-4">
        <MatsBrand link className="w-24" />
        <div className="flex items-center gap-2">
          {master ? (
            <Link href="/plataforma" className="chip !h-9 !px-3 text-sm">
              Panel maestro
            </Link>
          ) : (
            <span className="eyebrow hidden sm:inline">Panel del negocio</span>
          )}
          <LogoutButton next={`/${slug}/admin`} className="chip !h-9 !px-3 text-sm" />
        </div>
      </div>
      {biz && owner && academiaOn(biz) && (
        <nav className="mt-3 grid grid-cols-2 gap-2 text-[13px] font-semibold" aria-label="Paneles">
          <span className="btn btn-primary !min-h-10 !px-2 !text-[13px]">Panel de la tienda</span>
          <a href={`/${slug}/academia#/panel`} className="btn btn-outline !min-h-10 !px-2 !text-[13px]">
            Panel de la academia
          </a>
          {hasFeature(biz, "turnero") && (
            <a href={`/${slug}`} className="btn btn-outline !min-h-10 !px-2 !text-[13px]">
              Ir a la tienda
            </a>
          )}
          <a href={`/${slug}/academia`} className={`btn btn-outline !min-h-10 !px-2 !text-[13px]${hasFeature(biz, "turnero") ? "" : " col-span-2"}`}>
            Ir a la web académica
          </a>
        </nav>
      )}
      {biz && owner && <PlanBar slug={slug} biz={biz} offer={offer} supabase={supabase} />}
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

type Sb = Awaited<ReturnType<typeof createClient>>;

/** Cartel del plan arriba del panel: prueba (días que quedan), días de gracia, pausada o por vencer. */
async function PlanBar({ slug, biz, offer, supabase }: { slug: string; biz: Business; offer: Awaited<ReturnType<typeof matsOffer>>; supabase: Sb }) {
  const left = daysLeft(biz);
  if (left == null) return null;
  const trial = biz.plan === "free";
  const live = isLive(biz);
  // Fuera de la prueba solo avisamos los últimos 5 días.
  if (!trial && live && left > 5) return null;
  const pay = <PlanOffer slug={slug} name={biz.name} businessId={biz.id} supabase={supabase} mp={offer.mp} />;
  const n = (x: number) => `${x} ${x === 1 ? "día" : "días"}`;
  if (!live) {
    const { data: w } = await supabase.rpc("biz_wins", { p_business: biz.id });
    return (
      <div className="card mt-3 space-y-2 border-red-400/40 p-3.5 text-sm">
        <b className="block text-[15px]">⏸️ Tu tienda está en pausa</b>
        <p className="text-[var(--soft)]">
          Tus clientas ven «no disponible por el momento». <b className="text-[var(--ink)]">No se borró nada</b>
          {w && w.turnos > 0 ? `: tus ${w.turnos} reservas y ${w.clientas} clientas te esperan` : ": tus servicios y tus datos te esperan"}. Activala y vuelve al instante.
        </p>
        {pay}
      </div>
    );
  }
  if (left <= 0) {
    const g = Math.max(1, offer.grace + left);
    return (
      <div className="card mt-3 space-y-2 border-amber-300/40 p-3.5 text-sm">
        <b className="block text-[15px]">⏳ {trial ? "Terminó tu prueba gratis" : "Venció tu plan"}</b>
        <p className="text-[var(--soft)]">Te dejamos la tienda abierta <b className="brand">{n(g)} más</b> para que no pierdas reservas. Activala ahora y sigue todo igual.</p>
        {pay}
      </div>
    );
  }
  if (trial)
    return (
      <details className="card mt-3 p-3.5 text-sm" open={left <= 3}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
          <span>
            🎁 Prueba gratis: te quedan <b className="brand">{n(left)}</b>
          </span>
          {offer.wa ? (
            <a
              href={waLink(offer.wa, `¡Hola Multi Mats! Soy de ${biz.name} (/${slug}). Quiero activar mi plan.`)}
              target="_blank"
              rel="noopener"
              className="chip !h-8 shrink-0 !border-[#25d366]/60 text-[12.5px] !text-[#5ee08f]"
            >
              Activar por WhatsApp
            </a>
          ) : (
            <span className="chip !h-8 shrink-0 text-[12.5px]">Activar ▾</span>
          )}
        </summary>
        <div className="mt-3 space-y-2">
          {offer.early > 0 && (
            <p className="text-[13px]">
              ⚡ Si activás <b>antes de que termine la prueba</b>, tenés <b className="brand">{offer.early}% de descuento</b>.
            </p>
          )}
          {pay}
        </div>
      </details>
    );
  return (
    <div className="card mt-3 space-y-2 p-3.5 text-sm">
      <p>
        Tu plan vence en <b className="brand">{n(left)}</b>. Renová con un toque y se suman los días solos:
      </p>
      {pay}
    </div>
  );
}
