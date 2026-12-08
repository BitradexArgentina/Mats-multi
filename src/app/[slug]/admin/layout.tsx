import Link from "next/link";

const TABS = [
  ["", "Pedidos y turnos"],
  ["/catalogo", "Catálogo"],
  ["/agenda", "Agenda"],
  ["/cobros", "Cobros"],
  ["/marca", "Marca"],
] as const;

export default function AdminLayout({ children, params }: LayoutProps<"/[slug]/admin">) {
  return (
    <div className="space-y-6">
      <AdminNav params={params} />
      {children}
    </div>
  );
}

async function AdminNav({ params }: { params: LayoutProps<"/[slug]/admin">["params"] }) {
  const { slug } = await params;
  return (
    <nav className="no-scrollbar flex gap-2 overflow-x-auto border-b border-[var(--line)] pb-3 pt-3 text-sm">
      {TABS.map(([path, label]) => (
        <Link key={path} href={`/${slug}/admin${path}`} className="chip !h-9">
          {label}
        </Link>
      ))}
    </nav>
  );
}
