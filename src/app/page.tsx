import Link from "next/link";
import { Suspense } from "react";
import { formatPrice } from "@/lib/format";
import { listServices } from "@/lib/services";
import { supabaseConfigured } from "@/lib/supabase/env";

export default function Home() {
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Servicios</h1>
      <Suspense fallback={<p className="text-sm opacity-70">Cargando servicios…</p>}>
        <ServiceList />
      </Suspense>
    </section>
  );
}

async function ServiceList() {
  const services = await listServices();

  return (
    <>

      {!supabaseConfigured && (
        <p className="rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
          Falta configurar Supabase. Copiá <code>.env.example</code> a <code>.env.local</code> y
          completá los datos del proyecto.
        </p>
      )}

      {supabaseConfigured && services.length === 0 && (
        <p className="text-sm opacity-70">Todavía no hay servicios cargados.</p>
      )}

      <ul className="grid gap-4 sm:grid-cols-2">
        {services.map((s) => (
          <li key={s.id} className="rounded border border-black/10 p-4 dark:border-white/10">
            <Link href={`/servicios/${s.id}`} className="block space-y-1">
              <h2 className="font-medium">{s.name}</h2>
              <p className="text-sm opacity-70">
                {s.duration_minutes} min · {formatPrice(s.price_cents, s.currency)}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
