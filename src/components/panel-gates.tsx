import Link from "next/link";
import { betaOn } from "@/lib/beta";
import { hasFeature } from "@/lib/features";
import { MatsWa } from "@/components/mats-wa";
import { PlanCenter } from "@/components/plan-center";
import type { createClient } from "@/lib/supabase/server";
import type { Business } from "@/types/db";

type Sb = Awaited<ReturnType<typeof createClient>>;

/** Compra sin pago acreditado: el panel se habilita cuando entra el pago (Mercado Pago o transferencia aprobada). */
export async function PayGate({ biz, supabase, owner }: { biz: Business; supabase: Sb; owner: boolean }) {
  return (
    <section className="max-w-xl space-y-4">
      <div className="space-y-1">
        <p className="eyebrow">Tu plan</p>
        <h1 className="title-grad text-3xl">Activá tu panel</h1>
        <p className="muted text-sm">Tu tienda /{biz.slug} ya está reservada. El panel se habilita apenas se acredita el pago: con Mercado Pago es al instante; por transferencia, cuando aprobamos el comprobante.</p>
      </div>
      {owner ? (
        <PlanCenter slug={biz.slug} biz={biz} supabase={supabase} />
      ) : (
        <p className="card p-4 text-sm">El dueño de la tienda tiene que terminar el pago del plan.</p>
      )}
    </section>
  );
}

/** Tienda nueva: hasta terminar el asistente, el panel lleva al asistente (el avance queda guardado). */
export function WizardGate({ biz }: { biz: Business }) {
  const step = Math.min(8, (biz.brand?.wz?.s ?? 0) + 1);
  return (
    <section className="mx-auto max-w-md space-y-4 pt-2 text-center">
      <p className="eyebrow">Primero, tu tienda</p>
      <h1 className="title-grad text-[28px] leading-tight">Terminá de configurar tu tienda</h1>
      <p className="text-[14.5px] text-[var(--soft)]">
        Son unos minutos y queda lista para recibir reservas. Lo que ya cargaste está guardado: seguís desde donde quedaste. Al terminar se habilita todo el panel.
      </p>
      <div className="mx-auto flex max-w-xs gap-1" aria-label={`Paso ${step} de 8`}>
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} className={`h-1.5 flex-1 rounded-full ${i < step - 1 ? "bg-[var(--pk)]" : i === step - 1 ? "bg-[var(--pk)] opacity-60" : "bg-[var(--hair)]"}`} />
        ))}
      </div>
      <p className="muted text-[12.5px]">Paso {step} de 8</p>
      {/* Academia sola (en prueba: tiendas BETA): la guía rápida empieza por armar la academia. */}
      {betaOn(biz.slug) && hasFeature(biz, "academia") && !hasFeature(biz, "turnero") && step === 1 ? (
        <Link href={`/${biz.slug}/admin/academia-rapida`} className="btn btn-primary !min-h-14 w-full text-[16px]">
          ⚡ Armar mi academia
        </Link>
      ) : betaOn(biz.slug) && hasFeature(biz, "turnero") ? (
        // En prueba: un solo camino. La Carga rápida muestra todo lo que falta y lleva a cada paso.
        <Link href={`/${biz.slug}/admin/carga-rapida`} className="btn btn-primary !min-h-14 w-full text-[16px]">
          {step > 1 ? "⚡ Seguir armando mi tienda" : "⚡ Empezar a armar mi tienda"}
        </Link>
      ) : (
        <Link href={`/${biz.slug}/admin/empezar`} className="btn btn-primary !min-h-14 w-full text-[16px]">
          {step > 1 ? "Seguir configurando" : "Empezar"}
        </Link>
      )}
      <MatsWa outline label="¿Te ayudamos? Escribinos" text={`¡Hola Multi Mats! Soy de ${biz.name} (/${biz.slug}). Necesito ayuda para configurar mi tienda.`} />
    </section>
  );
}
