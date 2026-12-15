import Link from "next/link";
import { Suspense } from "react";
import { OopsNote } from "@/components/oops-note";
import { WhereBar } from "@/components/where-bar";
import { BottomNav, type NavIcon } from "@/components/bottom-nav";
import { MatsBrand } from "@/components/mats-brand";
import { hasFeature } from "@/lib/features";
import { requireMember, type Perm } from "@/lib/admin";
import { getBusiness, matsOffer, panelColor } from "@/lib/business";
import { PlanBar } from "@/components/plan-bar";
import { LogoutButton } from "@/components/logout-button";
import { createClient } from "@/lib/supabase/server";
import { AdminGate } from "@/components/admin-gate";
import { PayGate, WizardGate } from "@/components/panel-gates";
import { wizardPending } from "@/lib/setup";

export async function generateMetadata({ params }: LayoutProps<"/[slug]/admin">) {
  const { slug } = await params;
  return { manifest: `/${slug}/admin/manifest`, appleWebApp: { capable: true, title: "Panel", statusBarStyle: "black-translucent" as const } };
}

// Menú corto: lo de todos los días abajo; el resto adentro de «Más».
const TABS: [string, string, NavIcon][] = [
  ["", "Inicio", "home"],
  ["/agenda", "Turnos", "cal"],
  ["/catalogo", "Servicios", "list"],
  ["/clientas", "Clientes", "people"],
  ["/mas", "Más", "more"],
];
const MORE = ["/promos", "/cobros", "/marca", "/vidriera", "/cuenta", "/compartir", "/backup", "/empezar", "/armado"];

export default async function AdminLayout({
  children,
  params,
}: LayoutProps<"/[slug]/admin">) {
  const biz = await getBusiness((await params).slug);
  return (
    <div className="repaint space-y-5 pb-28" style={{ "--brand": panelColor(biz) } as React.CSSProperties}>
      <AdminNav params={params} />
      {biz && <WhereBar slug={biz.slug} />}
      <Suspense fallback={null}>
        <OopsNote />
      </Suspense>
      <Gated slug={biz.slug}>{children}</Gated>
    </div>
  );
}

/**
 * Candados del panel (Mats nunca queda bloqueado):
 * 1) Compra desde la página de ventas sin pago acreditado → aviso de pago en revisión o para pagar.
 * 2) Tienda nueva con el asistente sin terminar (solo el dueño real) → todo lleva al asistente.
 */
async function Gated({ slug, children }: { slug: string; children: React.ReactNode }) {
  const supabase = await createClient();
  const [{ data: master }, biz, { payOwner, member }] = await Promise.all([supabase.rpc("is_platform_admin"), getBusiness(slug), requireMember(slug)]);
  if (master || !member) return <>{children}</>;
  const unpaid = Boolean(biz.buy_at) && biz.plan === "free";
  const mode = unpaid ? "pay" : payOwner && wizardPending(biz) ? "wizard" : null;
  if (!mode) return <>{children}</>;
  const gate = mode === "pay" ? <PayGate biz={biz} supabase={supabase} owner={payOwner} /> : <WizardGate biz={biz} />;
  return (
    <AdminGate slug={slug} mode={mode} gate={gate}>
      {children}
    </AdminGate>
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

