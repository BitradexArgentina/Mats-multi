import { MatsBrand } from "@/components/mats-brand";
import { supabaseConfigured } from "@/lib/supabase/env";

// Landing de la plataforma. PENDIENTE (fase 6): precios, ejemplos y alta de negocios.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 p-6">
      <h1 className="relative -mx-2">
        <MatsBrand full className="mx-auto w-full max-w-[640px]" />
      </h1>
      <p className="font-head text-center text-xs font-semibold uppercase tracking-[.3em] text-[var(--soft)]">Plataforma de reservas</p>
      <p className="text-center text-lg text-[var(--soft)]">
        Tu tienda, tus turnos y tus cobros en un solo link. Cada negocio con su marca, su turnero y su panel.
      </p>
      {!supabaseConfigured && (
        <p className="card p-3 text-sm">
          Falta configurar Supabase. Copiá <code>.env.example</code> a <code>.env.local</code> y completá los
          datos del proyecto.
        </p>
      )}
    </main>
  );
}
