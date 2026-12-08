import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatPrice } from "@/lib/format";
import { getService } from "@/lib/services";

export default function ServicePage({ params }: PageProps<"/servicios/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm opacity-70">Cargando…</p>}>
      <ServiceDetail params={params} />
    </Suspense>
  );
}

async function ServiceDetail({ params }: Pick<PageProps<"/servicios/[id]">, "params">) {
  const { id } = await params;
  const service = await getService(id);
  if (!service) notFound();

  return (
    <article className="space-y-4">
      <h1 className="text-2xl font-semibold">{service.name}</h1>
      {service.description && <p>{service.description}</p>}
      <p className="text-sm opacity-70">
        {service.duration_minutes} min · {formatPrice(service.price_cents, service.currency)}
      </p>
      {/* PENDIENTE: selector de profesional + horario y "agregar al carrito". */}
      <p className="text-sm opacity-70">La elección de turno llega en el próximo paso.</p>
    </article>
  );
}
