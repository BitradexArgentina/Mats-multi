import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getBusiness } from "@/lib/business";
import { hasFeature } from "@/lib/features";
import { createClient } from "@/lib/supabase/server";
import type { Review } from "@/types/db";

export const metadata = { title: "El studio" };

export default function Page({ params }: PageProps<"/[slug]/studio">) {
  return (
    <Suspense fallback={<p className="muted py-6 text-sm">Cargando…</p>}>
      <Studio params={params} />
    </Suspense>
  );
}

async function Studio({ params }: Pick<PageProps<"/[slug]/studio">, "params">) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  if (!hasFeature(biz, "studio")) notFound();
  const s = biz.brand.studio ?? {};
  const supabase = await createClient();
  const { data } = await supabase
    .from("reviews")
    .select("*")
    .eq("business_id", biz.id)
    .eq("visible", true)
    .order("created_at", { ascending: false })
    .limit(20);
  const reviews = (data ?? []) as Review[];
  const policies = (s.policies ?? "").split("\n").map((l) => l.trim()).filter(Boolean);

  return (
    <div className="space-y-5 py-4">
      <Link href={`/${slug}`} className="muted text-sm">
        ← Volver a la tienda
      </Link>
      <h1 className="title-grad text-[34px] leading-tight">{biz.name}</h1>
      {s.about && (
        <section className="card space-y-2 p-4">
          <h2 className="eyebrow">Sobre nosotros</h2>
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-[var(--soft)]">{s.about}</p>
        </section>
      )}
      {policies.length > 0 && (
        <section className="card space-y-2 p-4">
          <h2 className="eyebrow">Políticas</h2>
          <ul className="space-y-1.5 text-[14.5px]">
            {policies.map((p, i) => (
              <li key={i} className="flex gap-2">
                <span className="brand">·</span> {p}
              </li>
            ))}
          </ul>
        </section>
      )}
      {(s.faq ?? []).length > 0 && (
        <section className="space-y-2">
          <h2 className="eyebrow">Preguntas frecuentes</h2>
          {(s.faq ?? []).map((x, i) => (
            <details key={i} className="card group p-4">
              <summary className="cursor-pointer list-none font-semibold">
                {x.q} <span className="brand float-right transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 whitespace-pre-line text-[14.5px] text-[var(--soft)]">{x.a}</p>
            </details>
          ))}
        </section>
      )}
      {reviews.length > 0 && (
        <section className="space-y-2">
          <h2 className="eyebrow">Lo que dicen nuestros clientes</h2>
          {reviews.map((r) => (
            <article key={r.id} className="card space-y-1 p-4">
              <div className="flex items-center justify-between gap-2">
                <b>{r.name}</b>
                <span className="text-[var(--pk)]">{"★".repeat(Math.max(0, Math.min(5, r.rating)))}</span>
              </div>
              {r.comment && <p className="text-[14.5px] text-[var(--soft)]">{r.comment}</p>}
            </article>
          ))}
        </section>
      )}
      {!s.about && !policies.length && !(s.faq ?? []).length && !reviews.length && (
        <p className="card p-4 text-sm text-[var(--soft)]">Muy pronto vas a conocer más de nosotros.</p>
      )}
      <Link href={`/${slug}#servicios`} className="btn btn-primary">
        Reservar turno
      </Link>
    </div>
  );
}
