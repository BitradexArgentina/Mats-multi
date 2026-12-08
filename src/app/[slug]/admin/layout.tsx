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
    <nav className="flex gap-2 overflow-x-auto border-b border-current/10 pb-3 text-sm">
      {TABS.map(([path, label]) => (
        <Link key={path} href={`/${slug}/admin${path}`} className="whitespace-nowrap rounded-full border border-current/15 px-3 py-1.5">
          {label}
        </Link>
      ))}
    </nav>
  );
}
