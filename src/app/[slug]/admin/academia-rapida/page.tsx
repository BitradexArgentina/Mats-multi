import { Suspense } from "react";
import Link from "next/link";
import Loading from "@/app/[slug]/admin/loading";
import { NoAccess } from "@/components/form";
import { AcademiaQuick } from "@/components/academia-quick";
import { requireMember } from "@/lib/admin";
import { betaOn } from "@/lib/beta";
import { hasFeature } from "@/lib/features";
import { wizardPending } from "@/lib/setup";

/** «Armá tu academia en minutos» (en prueba: solo tiendas BETA). */
export default function Page({ params }: PageProps<"/[slug]/admin/academia-rapida">) {
  return (
    <Suspense fallback={<Loading />}>
      <Body params={params} />
    </Suspense>
  );
}

async function Body({ params }: Pick<PageProps<"/[slug]/admin/academia-rapida">, "params">) {
  const { slug } = await params;
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) return <NoAccess owner />;
  if (!betaOn(slug) || !hasFeature(biz, "academia"))
    return (
      <section className="card p-4 text-sm">
        Esta función todavía no está disponible para tu tienda.{" "}
        <Link href={`/${slug}/admin`} className="brand underline">
          Volver
        </Link>
      </section>
    );
  const { data: cfg } = await supabase.from("academia_cfg").select("val").eq("business_id", biz.id).eq("key", "state").maybeSingle();
  const pay = ((cfg?.val as { pay?: { meses?: number; senia?: number; passPct?: number } } | null)?.pay ?? {}) as { meses?: number; senia?: number; passPct?: number };
  return (
    <section className="mx-auto max-w-2xl space-y-3">
      <h1 className="title-grad text-[30px] leading-none">Armá tu academia</h1>
      <p className="muted text-[13px]">En pocos minutos: tu portada, las reglas, el banner y después tus cursos. Todo se puede cambiar cuando quieras.</p>
      <AcademiaQuick
        slug={slug}
        business={biz.id}
        ctx={{ name: biz.name, transfer: !!biz.payments?.transfer, mp: !!(biz.payments?.mp || biz.payments?.mpauto) }}
        pending={wizardPending(biz)}
        start={{ ...(pay.meses ? { meses: pay.meses } : {}), ...(typeof pay.senia === "number" ? { senia: pay.senia } : {}), ...(pay.passPct ? { passPct: pay.passPct } : {}) }}
      />
    </section>
  );
}
