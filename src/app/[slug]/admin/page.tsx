import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";

export default function AdminPage({ params }: PageProps<"/[slug]/admin">) {
  return (
    <Suspense fallback={<p className="text-sm opacity-60">Cargando panel…</p>}>
      <Admin params={params} />
    </Suspense>
  );
}

async function Admin({ params }: Pick<PageProps<"/[slug]/admin">, "params">) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  const supabase = await createClient();

  const { data: claims } = await supabase.auth.getClaims();
  if (!claims) redirect(`/login?next=/${slug}/admin`);

  const { data: allowed } = await supabase.rpc("is_member", { p_business: biz.id });
  if (!allowed) {
    return (
      <section className="space-y-2">
        <h1 className="text-xl font-semibold">Sin acceso</h1>
        <p className="text-sm opacity-70">Tu cuenta no administra {biz.name}.</p>
      </section>
    );
  }

  // PENDIENTE (fase 3): cada sección del panel.
  const sections = [
    ["Pedidos y turnos", "Aprobar transferencias, confirmar, cancelar o mover turnos."],
    ["Agenda", "Días, horarios, intervalo, anticipación, feriados y bloqueos."],
    ["Catálogo", "Servicios y productos con fotos, duración, precio y seña."],
    ["Equipo", "Profesionales, invitados y permisos."],
    ["Cobros", "Titular, banco, alias, CBU, CVU y Mercado Pago."],
    ["Marca", "Logo, portada, colores y textos."],
  ] as const;

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Panel de {biz.name}</h1>
        <Link href={`/${slug}`} className="text-sm underline">
          Ver tienda
        </Link>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {sections.map(([title, desc]) => (
          <li key={title} className="rounded-xl border border-current/10 p-4">
            <h2 className="font-medium">{title}</h2>
            <p className="text-sm opacity-70">{desc}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
