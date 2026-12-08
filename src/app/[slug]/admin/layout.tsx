import Link from "next/link";
import { MatsBrand } from "@/components/mats-brand";
import { createClient } from "@/lib/supabase/server";

const TABS = [
  ["", "Pedidos y turnos"],
  ["/catalogo", "Catálogo"],
  ["/agenda", "Agenda"],
  ["/cobros", "Cobros"],
  ["/marca", "Marca"],
  ["/cuenta", "Mi cuenta"],
] as const;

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
  const { data: master } = await supabase.rpc("is_platform_admin");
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
      <nav className="no-scrollbar flex gap-2 overflow-x-auto border-b border-[var(--line)] pb-3 pt-3 text-sm">
        {TABS.map(([path, label]) => (
          <Link key={path} href={`/${slug}/admin${path}`} className="chip !h-9">
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
