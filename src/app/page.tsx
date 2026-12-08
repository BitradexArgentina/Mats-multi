import { supabaseConfigured } from "@/lib/supabase/env";

// Landing de la plataforma. PENDIENTE (fase 6): precios, ejemplos y alta de negocios.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 p-6">
      <h1 className="text-4xl font-semibold">Mats</h1>
      <p className="text-lg opacity-80">
        Tu tienda, tus turnos y tus cobros en un solo link. Cada negocio con su marca, su turnero y su panel.
      </p>
      {!supabaseConfigured && (
        <p className="rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
          Falta configurar Supabase. Copiá <code>.env.example</code> a <code>.env.local</code> y completá los
          datos del proyecto.
        </p>
      )}
    </main>
  );
}
