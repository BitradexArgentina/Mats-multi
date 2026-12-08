import Link from "next/link";
import { BottomNav, type NavIcon } from "@/components/bottom-nav";
import { MatsBrand } from "@/components/mats-brand";
import { daysLeft, hasFeature, isLive } from "@/lib/features";
import { requireMember, type Perm } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";

const TABS: [string, string, NavIcon][] = [
  ["", "Inicio", "home"],
  ["/agenda", "Turnos", "cal"],
  ["/clientas", "Clientas", "people"],
  ["/catalogo", "Servicios", "list"],
  ["/promos", "Promos", "gift"],
  ["/cobros", "Cobros", "cash"],
  ["/marca", "Marca", "brush"],
  ["/cuenta", "Cuenta", "user"],
];

export default function AdminLayout({
  children,
  params,
}: LayoutProps<"/[slug]/admin">) {
  return (
    <div className="space-y-6">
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
  const [{ data: master }, { data: biz }] = await Promise.all([
    supabase.rpc("is_platform_admin"),
    supabase
      .from("businesses")
      .select("status, active_until, plan, features")
      .eq("slug", slug)
      .maybeSingle(),
  ]);
  const left = biz ? daysLeft(biz) : null;
  const { can } = await requireMember(slug);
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
        <p className="card mt-3 border-red-400/40 p-3 text-sm text-red-200">
          Tu tienda está <b>pausada</b>: los clientes ven &quot;no disponible
          por el momento&quot;. Tus datos están guardados. Escribile a Mats para
          renovar y se vuelve a ver al instante.
        </p>
      )}
      {biz && isLive(biz) && left != null && left <= 5 && (
        <p className="card mt-3 p-3 text-sm">
          Tu plan vence en{" "}
          <b className="brand">
            {left} {left === 1 ? "día" : "días"}
          </b>
          . Escribile a Mats para renovar.
        </p>
      )}
      <BottomNav
        items={TABS.filter(
          ([path]) =>
            (!NEED[path] || can(NEED[path])) &&
            (path !== "/clientas" || (biz && hasFeature(biz, "clientes"))) &&
            (path !== "/promos" || (biz && ["fidelidad", "cupones", "giftcards"].some((k) => hasFeature(biz, k as "cupones")))),
        ).map(([path, label, icon]) => ({
          href: `/${slug}/admin${path}`,
          label,
          icon,
          exact: path === "",
        }))}
      />
    </>
  );
}
