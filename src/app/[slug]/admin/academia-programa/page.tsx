import { Suspense } from "react";
import Link from "next/link";
import Loading from "@/app/[slug]/admin/loading";
import { NoAccess } from "@/components/form";
import { CourseFromProgram } from "@/components/course-from-program";
import { requireMember } from "@/lib/admin";
import { betaOn } from "@/lib/beta";
import { hasFeature } from "@/lib/features";

/** «Armá un curso desde el programa» (en prueba: solo tiendas BETA). */
export default function Page({ params }: PageProps<"/[slug]/admin/academia-programa">) {
  return (
    <Suspense fallback={<Loading />}>
      <Body params={params} />
    </Suspense>
  );
}

async function Body({ params }: Pick<PageProps<"/[slug]/admin/academia-programa">, "params">) {
  const { slug } = await params;
  const { biz, owner } = await requireMember(slug);
  if (!owner) return <NoAccess owner />;
  if (!betaOn(slug) || !hasFeature(biz, "academia"))
    return (
      <section className="card p-4 text-sm">
        Esta función todavía no está disponible para tu tienda. <Link href={`/${slug}/admin`} className="brand underline">Volver</Link>
      </section>
    );
  return (
    <section className="mx-auto max-w-2xl space-y-3">
      <h1 className="title-grad text-[30px] leading-none">Curso desde el programa</h1>
      <CourseFromProgram slug={slug} business={biz.id} />
    </section>
  );
}
