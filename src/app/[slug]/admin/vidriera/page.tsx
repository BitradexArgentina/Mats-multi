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
import { listItems } from "@/lib/business";
import { SeeStore } from "@/components/store-spot";
import { WorksAdmin } from "./works-admin";

export const metadata = { title: "Vidriera" };

const WORKS = 16;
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
    // Solo fotos y videos guardados en la carpeta de ESTA tienda (aislamiento total).
    // (o las fotos de muestra de las tiendas demo, servidas por Multi Mats en /demo/<tienda>/)
    const own = (u: unknown) =>
      typeof u === "string" &&
      ((/^https:\/\/[^\s]+\/storage\/v1\/object\/public\/media\//.test(u) && u.includes(`/media/${biz.id}/`)) ||
        new RegExp(`^(https://mats-multi\\.multimats\\.workers\\.dev)?/demo/${slug}/[\\w.-]+$`).test(u));
    let raw: unknown[] = [];
    try {
      raw = JSON.parse(String(form.get("works_json") ?? "[]"));
    } catch {}
    brand.works = (Array.isArray(raw) ? raw : [])
      .filter((w): w is Record<string, unknown> => !!w && typeof w === "object" && own((w as Record<string, unknown>).url))
      .slice(0, WORKS)
      .map((w) => ({
        url: String(w.url),
        caption: String(w.caption ?? "").slice(0, 60),
        ...(w.t === "v" ? { t: "v" as const, po: own(w.po) ? String(w.po) : "" } : {}),
        ...(typeof w.svc === "string" && /^[0-9a-f-]{36}$/.test(w.svc) ? { svc: w.svc } : {}),
      }));
    brand.wkpro = txt(form, "wkpro", 90);
    brand.wkoff = form.get("wk_on") !== "on";
  }
  // Recomendados del checkout: hasta 8, en el orden tildado.
  const recs = form.getAll("recs").map(String).filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 8);
  brand.recs = recs;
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
      to: txt(form, "p_to", 200),
      link: /^(https:\/\/|\/)[^\s<>"']+$/.test(txt(form, "p_link", 400)) ? txt(form, "p_link", 400) : "",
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

  const b = biz.brand;
  const f = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";

  const items = await listItems(biz.id);
  const services = items.filter((i) => i.kind === "service").map((i) => ({ id: i.id, name: i.name }));
  const dests: [string, string][] = [
    ["#servicios", "La lista de servicios de la tienda"],
    ...(hasFeature(biz, "giftcards") ? ([[`/${slug}/regalo`, "Comprar una gift card"]] as [string, string][]) : []),
    ...(hasFeature(biz, "academia") ? ([[`/${slug}/academia`, "La academia (cursos)"]] as [string, string][]) : []),
    ["wa", "Escribir por WhatsApp a la tienda"],
    ...items.filter((i) => i.active !== false).map((i) => [`/${slug}/s/${i.id}`, `${i.kind === "service" ? "Servicio" : "Producto"}: ${i.name}`] as [string, string]),
  ];
  const picks = b.recs ?? [];

  return (
    <form action={save.bind(null, slug)} className="max-w-xl space-y-6">
      <div className="flex items-end justify-between gap-3">
        <h1 className="title-grad text-3xl">Vidriera</h1>
        <Link href={`/${slug}/admin/marca`} className="muted text-sm">
          ← Marca
        </Link>
      </div>
      <div className="card space-y-2 p-3.5 text-[13.5px] leading-relaxed">
        <p>
          La <b>vidriera</b> es lo que hace que tu tienda venda sola: muestra tus resultados, responde dudas antes de que te escriban y ofrece algo más en el momento justo. Completá lo que quieras: lo que dejes vacío no aparece en tu tienda.
        </p>
        <SeeStore slug={slug} className="w-full" />
      </div>

      {tr && (
        <fieldset className="space-y-3">
          <legend className="eyebrow mb-2">📸 Carrusel «Nuestros trabajos»</legend>
          <Guide
            what="Muestra fotos y videos cortos de tus trabajos reales en la portada. Se mueve solo de lado a lado y, al tocar una foto, el cliente la ve grande y puede reservar ese servicio directo."
            fill={["Subí tus mejores resultados (hasta 16). Cambiá el orden con las flechas: la primera es la que se ve primero.", "Texto (opcional): una frase corta que va sobre la foto, por ejemplo «Lifting + tinte».", "Servicio: elegí qué servicio se hizo en esa foto. Así el cliente ve el precio y lo reserva con un toque.", "Frase de confianza: va al lado del título, por ejemplo tus años de experiencia."]}
            size="Fotos verticales 4:5, ideal 1080 × 1350 px (JPG o PNG). Videos verticales 9:16, ideal 1080 × 1920, de 10 segundos como máximo. Buena luz, fondo prolijo y el resultado al centro."
          />
          <label className="card flex items-center justify-between gap-3 p-3.5 text-sm">
            <span>
              <b className="block">Mostrar el carrusel en la tienda</b>
              <span className="muted text-[12.5px]">Apagado: no aparece en la tienda, pero tus fotos quedan guardadas.</span>
            </span>
            <input type="checkbox" name="wk_on" defaultChecked={!b.wkoff} className="h-5 w-5 shrink-0 accent-[var(--pk)]" />
          </label>
          <WorksAdmin businessId={biz.id} initial={b.works ?? []} pro={b.wkpro ?? ""} services={services} />
        </fieldset>
      )}

      <fieldset className="space-y-3">
        <legend className="eyebrow mb-2">✨ Recomendados al pagar</legend>
        <Guide
          what="Cuando el cliente está por pagar, le mostramos otros servicios o productos para sumar a la misma compra. Si es un servicio, elige día y horario ahí mismo; si es un producto, la cantidad. No sale del pago ni pierde lo que completó."
          fill={["Tildá hasta 8 servicios o productos en el orden en que querés que aparezcan.", "Si no tildás ninguno, mostramos tus servicios automáticamente.", "Nunca se muestra algo que el cliente ya tiene en el carrito."]}
          size="Usa la foto de cada servicio (cuadrada, 1080 × 1080 px). Sin foto se muestra un dibujo elegante del rubro."
        />
        <div className="grid gap-2 sm:grid-cols-2">
          {items
            .filter((i) => Number(i.price) > 0)
            .map((i) => (
              <label key={i.id} className="flex items-center gap-2.5 rounded-xl border border-[var(--hair)] bg-[var(--s1)] p-2.5 text-sm">
                <input type="checkbox" name="recs" value={i.id} defaultChecked={picks.includes(i.id)} className="h-5 w-5 accent-[var(--pk)]" />
                <span className="min-w-0">
                  <b className="block truncate">{i.name}</b>
                  <small className="muted">{i.kind === "service" ? "Servicio" : "Producto"}</small>
                </span>
              </label>
            ))}
        </div>
      </fieldset>

      {st && (
        <fieldset className="space-y-3">
          <legend className="eyebrow mb-2">🏛️ Página del studio</legend>
          <Guide
            what="Una página aparte de tu tienda con tu historia, tus reglas y las preguntas que más te hacen. Da confianza y te ahorra responder lo mismo por WhatsApp."
            fill={["Sobre nosotros: quién sos, desde cuándo trabajás y qué te diferencia (hasta 800 letras).", "Políticas: una regla por renglón, por ejemplo tolerancia de llegada, señas y cancelaciones.", "Preguntas frecuentes: hasta 6, cada una con su respuesta corta."]}
            size="No lleva fotos: usa tu logo y tus colores. Las reseñas de tus clientes aparecen solas."
          />
          <LimitedField label="Sobre nosotros" name="about" max={800} defaultValue={b.studio?.about ?? ""} multiline />
          <LimitedField label="Políticas (una por renglón)" name="policies" max={1200} defaultValue={b.studio?.policies ?? ""} multiline />
          <p className="muted text-[13px]">Preguntas frecuentes</p>
          {Array.from({ length: FAQS }, (_, i) => (
            <div key={i} className="card space-y-2 p-3">
              <input name={`q${i}`} maxLength={120} defaultValue={b.studio?.faq?.[i]?.q ?? ""} placeholder={`Pregunta ${i + 1} (ej: ¿Cuánto dura el turno?)`} className={`${f} text-sm`} />
              <textarea name={`a${i}`} maxLength={400} defaultValue={b.studio?.faq?.[i]?.a ?? ""} placeholder="Respuesta corta y clara" rows={2} className={`${f} text-sm`} />
            </div>
          ))}
        </fieldset>
      )}

      {pr && (
        <fieldset className="space-y-3">
          <legend className="eyebrow mb-2">🎉 Promo emergente</legend>
          <Guide
            what="Un cartel que aparece una sola vez cuando alguien entra a tu tienda. Sirve para lanzar una oferta, un servicio nuevo o una fecha especial."
            fill={["Prendé «Mostrar la promo» para que aparezca.", "Título: corto y directo, por ejemplo «20% OFF en lifting» (40 letras).", "Texto: qué incluye y hasta cuándo (160 letras).", "Texto del botón: por ejemplo «Quiero mi turno» (24 letras).", "Destino: elegí de la lista a dónde lleva el botón (servicios, un servicio puntual, gift cards, academia o WhatsApp) o pegá cualquier link.", "Fecha: el último día que se muestra; después se apaga sola."]}
            size="Imagen horizontal 1200 × 800 px (3:2), liviana, con el producto o el resultado al centro y sin textos chiquitos."
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="p_on" defaultChecked={b.promo?.on} className="h-4 w-4 accent-[var(--pk)]" /> Mostrar la promo al entrar a la tienda
          </label>
          <LimitedField label="Título" name="p_title" max={40} defaultValue={b.promo?.title ?? ""} />
          <LimitedField label="Texto" name="p_text" max={160} defaultValue={b.promo?.text ?? ""} multiline />
          <LimitedField label="Texto del botón" name="p_cta" max={24} defaultValue={b.promo?.cta ?? ""} />
          <label className="block space-y-1 text-sm">
            <span className="muted">¿A dónde lleva el botón?</span>
            <select name="p_to" defaultValue={b.promo?.to || "#servicios"} className={f}>
              {dests.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-sm">
            <span className="muted">O pegá un link (opcional · si lo completás, tiene prioridad)</span>
            <input name="p_link" type="url" inputMode="url" defaultValue={b.promo?.link ?? ""} placeholder="https://… (Instagram, un formulario, otra página)" className={f} />
          </label>
          <ImageUpload label="Imagen (opcional) · 1200 × 800 px" name="p_img" businessId={biz.id} folder="marca" defaultValue={b.promo?.img} max={1200} wide />
          <label className="block space-y-1 text-sm">
            <span className="muted">Se deja de mostrar el (opcional)</span>
            <input type="date" name="p_until" defaultValue={b.promo?.until ?? ""} className={f} />
          </label>
        </fieldset>
      )}

      <div className="sticky bottom-24 z-[5]">
        <Save>Guardar vidriera</Save>
      </div>
    </form>
  );
}

/** Explicación de cada parte: para qué sirve, qué completar y medidas de las fotos. */
function Guide({ what, fill, size }: { what: string; fill: string[]; size: string }) {
  return (
    <div className="space-y-2 rounded-xl border border-[var(--gold-line)] bg-[color-mix(in_srgb,var(--pk)_6%,transparent)] p-3 text-[13px] leading-relaxed">
      <p>
        <b className="text-[var(--pk)]">Para qué sirve: </b>
        {what}
      </p>
      <div>
        <b className="text-[var(--pk)]">Qué completar:</b>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          {fill.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
      <p>
        <b className="text-[var(--pk)]">Medidas recomendadas: </b>
        {size}
      </p>
    </div>
  );
}
