import { Suspense } from "react";
import Loading from "@/app/[slug]/admin/loading";
import { requireMember } from "@/lib/admin";
import { guideFor } from "@/lib/guide";

export const metadata = { title: "Seguí mejorando tu tienda" };

export default function Page({ params }: PageProps<"/[slug]/admin/guia">) {
  return (
    <Suspense fallback={<Loading />}>
      <Guia params={params} />
    </Suspense>
  );
}

/** Guía corta después del asistente: lo que conviene completar, según lo que incluye el plan. */
async function Guia({ params }: Pick<PageProps<"/[slug]/admin/guia">, "params">) {
  const { slug } = await params;
  const { biz } = await requireMember(slug);
  const tips = guideFor(biz);
  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <div className="space-y-1">
        <p className="eyebrow">Guía</p>
        <h1 className="title-grad text-3xl">Seguí mejorando tu tienda</h1>
        <p className="muted text-sm">
          Tu tienda ya funciona. Esto es lo que más ayuda a vender, en el orden que conviene. Hacelo de a poco, cuando tengas un rato: nada es obligatorio. Esta guía se arma con lo que incluye tu plan y se actualiza sola si cambiás de plan.
        </p>
      </div>
      <ol className="space-y-2">
        {tips.map((x, i) => (
          <li key={x.t}>
            <a href={x.href} className="card flex items-start gap-3 p-3.5 transition hover:brightness-125">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--hair)] text-[18px]">{x.icon}</span>
              <span className="min-w-0 flex-1">
                <b className="block text-[14.5px]">
                  {i + 1}. {x.t}
                </b>
                <span className="block text-[12.5px] leading-snug text-[var(--soft)]">{x.d}</span>
              </span>
              <span className="self-center text-[var(--pk)]">→</span>
            </a>
          </li>
        ))}
      </ol>
      <p className="card p-4 text-[13px] leading-relaxed text-[var(--soft)]">
        Esto es solo el comienzo: tu panel tiene muchas más funciones (agenda semanal, lista de espera, caja del día, estadísticas y más). Las encontrás en <b className="text-[var(--ink)]">Más</b>, abajo a la derecha. Si querés ayuda, escribinos por WhatsApp desde Soporte.
      </p>
    </section>
  );
}
