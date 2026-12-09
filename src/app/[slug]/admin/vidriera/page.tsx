import Loading from "@/app/[slug]/admin/loading";
import { refreshStore } from "@/lib/business";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { NoAccess, Save } from "@/components/form";
import { ImageUpload } from "@/components/image-upload";
import { LimitedField } from "@/components/limited-field";
import { requireMember, txt, url } from "@/lib/admin";
import { hasFeature } from "@/lib/features";

export const metadata = { title: "Vidriera" };

const WORKS = 9;
const FAQS = 6;

export default function Page({ params }: PageProps<"/[slug]/admin/vidriera">) {
  return (
    <Suspense fallback={<Loading />}>
      <Vidriera params={params} />
    </Suspense>
  );
}

async function save(slug: string, form: FormData) {
  "use server";
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) throw new Error("NO_AUTORIZADO");
  const brand = { ...biz.brand };
  if (hasFeature(biz, "trabajos")) {
    brand.works = Array.from({ length: WORKS }, (_, i) => ({ url: url(form, `w${i}`) ?? "", caption: txt(form, `wc${i}`, 60) })).filter((w) => w.url);
  }
  if (hasFeature(biz, "studio")) {
    brand.studio = {
      about: txt(form, "about", 800),
      policies: txt(form, "policies", 1200),
      faq: Array.from({ length: FAQS }, (_, i) => ({ q: txt(form, `q${i}`, 120), a: txt(form, `a${i}`, 400) })).filter((x) => x.q && x.a),
    };
  }
  if (hasFeature(biz, "promo")) {
    const until = txt(form, "p_until", 10);
    brand.promo = {
      on: form.get("p_on") === "on",
      title: txt(form, "p_title", 40),
      text: txt(form, "p_text", 160),
      img: url(form, "p_img"),
      cta: txt(form, "p_cta", 24),
      until: /^\d{4}-\d{2}-\d{2}$/.test(until) ? until : "",
    };
  }
  const { error } = await supabase.from("businesses").update({ brand }).eq("id", biz.id);
  if (error) throw new Error(error.message);
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
}

async function Vidriera({ params }: Pick<PageProps<"/[slug]/admin/vidriera">, "params">) {
  const { slug } = await params;
  const { biz, owner } = await requireMember(slug);
  if (!owner) return <NoAccess owner />;
  const tr = hasFeature(biz, "trabajos");
  const st = hasFeature(biz, "studio");
  const pr = hasFeature(biz, "promo");
  if (!tr && !st && !pr) return <p className="card p-4 text-sm">La vidriera no está activa en tu plan. Escribile a Mats para sumarla.</p>;
  const b = biz.brand;
  const f = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";

  return (
    <form action={save.bind(null, slug)} className="max-w-xl space-y-6">
      <div className="flex items-end justify-between gap-3">
        <h1 className="title-grad text-3xl">Vidriera</h1>
        <Link href={`/${slug}/admin/marca`} className="muted text-sm">
          ← Marca
        </Link>
      </div>

      {tr && (
        <fieldset className="space-y-3">
          <legend className="eyebrow mb-2">📸 Carrusel de trabajos</legend>
          <p className="muted text-[13px]">Hasta {WORKS} fotos de tus trabajos. Se ven en la tienda en un carrusel que se desliza.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Array.from({ length: WORKS }, (_, i) => (
              <div key={i} className="space-y-1.5">
                <ImageUpload label={`Foto ${i + 1}`} name={`w${i}`} businessId={biz.id} folder="trabajos" defaultValue={b.works?.[i]?.url} max={1200} />
                <input name={`wc${i}`} maxLength={60} defaultValue={b.works?.[i]?.caption ?? ""} placeholder="Epígrafe (opcional)" className={`${f} text-xs`} />
              </div>
            ))}
          </div>
        </fieldset>
      )}

      {st && (
        <fieldset className="space-y-3">
          <legend className="eyebrow mb-2">🏛️ Página del studio</legend>
          <LimitedField label="Sobre nosotros" name="about" max={800} defaultValue={b.studio?.about ?? ""} multiline />
          <LimitedField label="Políticas (una por renglón)" name="policies" max={1200} defaultValue={b.studio?.policies ?? ""} multiline />
          <p className="muted text-[13px]">Preguntas frecuentes</p>
          {Array.from({ length: FAQS }, (_, i) => (
            <div key={i} className="card space-y-2 p-3">
              <input name={`q${i}`} maxLength={120} defaultValue={b.studio?.faq?.[i]?.q ?? ""} placeholder={`Pregunta ${i + 1}`} className={`${f} text-sm`} />
              <textarea name={`a${i}`} maxLength={400} defaultValue={b.studio?.faq?.[i]?.a ?? ""} placeholder="Respuesta" rows={2} className={`${f} text-sm`} />
            </div>
          ))}
          <p className="muted text-[12px]">Las reseñas de tus clientas aparecen solas en esa página.</p>
        </fieldset>
      )}

      {pr && (
        <fieldset className="space-y-3">
          <legend className="eyebrow mb-2">🎉 Promo emergente</legend>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="p_on" defaultChecked={b.promo?.on} className="h-4 w-4 accent-[var(--pk)]" /> Mostrar la promo al entrar a la tienda
          </label>
          <LimitedField label="Título" name="p_title" max={40} defaultValue={b.promo?.title ?? ""} />
          <LimitedField label="Texto" name="p_text" max={160} defaultValue={b.promo?.text ?? ""} multiline />
          <LimitedField label="Texto del botón" name="p_cta" max={24} defaultValue={b.promo?.cta ?? ""} />
          <ImageUpload label="Imagen (opcional)" name="p_img" businessId={biz.id} folder="marca" defaultValue={b.promo?.img} max={1200} wide />
          <label className="block space-y-1 text-sm">
            <span className="muted">Se deja de mostrar el (opcional)</span>
            <input type="date" name="p_until" defaultValue={b.promo?.until ?? ""} className={f} />
          </label>
        </fieldset>
      )}

      <Save>Guardar vidriera</Save>
    </form>
  );
}
