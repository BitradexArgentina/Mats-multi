import { BgAdvice } from "@/components/bg-advice";
import { BrandWriter } from "@/components/brand-writer";
import { betaOn } from "@/lib/beta";
import { RUBROS } from "@/lib/rubros";
import { oops } from "@/lib/oops";
import { refreshStore } from "@/lib/business";
import Link from "next/link";
import { MiTiendaTabs } from "@/components/mi-tienda-tabs";
import { FormTabs } from "@/components/form-tabs";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { Field, NoAccess, Save } from "@/components/form";
import { Soc } from "@/components/icons";
import { ImageUpload } from "@/components/image-upload";
import { LimitedField } from "@/components/limited-field";
import { hasFeature } from "@/lib/features";
import { HEADLINE_MAX, TEXTS, WELCOME_MAX, ctxOf } from "@/lib/texts";
import { num, requireMember, txt, url } from "@/lib/admin";
import { brandColor } from "@/lib/business";
import { BACKGROUNDS, FONTS, PALETTES, isHex } from "@/lib/themes";

const hexOf = (v: FormDataEntryValue | null) => (isHex(String(v ?? "")) ? String(v).toLowerCase() : undefined);
import { ThemePicker } from "@/components/theme-picker";
import { SectionsEditor } from "@/components/sections-editor";
import { SeeStore, Spot, type Zone } from "@/components/store-spot";

/** Recomendación de medida y formato para cada foto. */
function Tip({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-[var(--gold-line)] bg-[var(--s1)] px-3 py-2 text-[12.5px] leading-snug text-[var(--soft)] [&_b]:text-[var(--ink)]">{children}</p>;
}

const GROUP_ZONE: Record<string, [Zone | Zone[], string]> = {
  Portada: [["eyebrow", "buttons"], "El texto chico arriba del nombre y los 2 botones de la portada."],
  "Lista de servicios": ["services", "El título que va arriba de tu lista de servicios."],
  "Ubicación": ["map", "El título de la parte del mapa."],
  "Cartel final": ["cartel", "El cartel con botón «Reservar» al final de la tienda."],
  "Tarjeta del turno": ["hero", "La tarjeta «Turno confirmado» que tu cliente descarga y comparte en sus historias."],
};

const pickKey = (list: { key: string }[], v: FormDataEntryValue | null) =>
  list.some((o) => o.key === v) ? String(v) : "";

export const metadata = { title: "Mi tienda" };

export default function Page({ params }: PageProps<"/[slug]/admin/marca">) {
  return (
    <Suspense>
      <Marca params={params} />
    </Suspense>
  );
}

async function save(slug: string, form: FormData) {
  "use server";
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) await oops("NO_AUTORIZADO");
  // «Diseño libre» (interruptor por tienda): colores propios, foto de fondo, secciones e ícono.
  const free = hasFeature(biz, "diseno");
  const hx = (v: FormDataEntryValue | null) => (free ? hexOf(v) : undefined);
  let layout = biz.brand.layout;
  if (free) {
    try {
      const l = JSON.parse(txt(form, "layout", 2000) || "{}");
      layout = { order: (Array.isArray(l.order) ? l.order : []).map(String).slice(0, 20), hide: (Array.isArray(l.hide) ? l.hide : []).map(String).slice(0, 20) };
    } catch {}
  }
  const { error } = await supabase
    .from("businesses")
    .update({
      name: txt(form, "name", 80) || biz.name,
      brand: {
        ...biz.brand,
        logo: url(form, "logo"),
        cover: url(form, "cover"),
        bgImg: free ? url(form, "bgImg") : biz.brand.bgImg,
        bgDim: free ? Math.round(num(form, "bgDim", 30, 95, 72)) : biz.brand.bgDim,
        icon: free ? url(form, "icon") : biz.brand.icon,
        layout,
        palette: pickKey(PALETTES, form.get("palette")) || hx(form.get("palette")) || biz.brand.palette,
        panelPalette: pickKey(PALETTES, form.get("panelPalette")) || hx(form.get("panelPalette")),
        bg: pickKey(BACKGROUNDS, form.get("bg")) || hx(form.get("bg")) || "negro",
        font: pickKey(FONTS, form.get("font")) || "mats",
        theme: form.get("theme") === "light" ? "light" : "dark",
        headline: txt(form, "headline", HEADLINE_MAX),
        welcome: txt(form, "welcome", WELCOME_MAX),
        texts: Object.fromEntries(
          TEXTS.map((d) => [d.key, txt(form, `t_${d.key}`, d.max)]).filter(
            ([, v]) => v,
          ),
        ),
      },
      contact: {
        whatsapp: txt(form, "whatsapp", 20).replace(/\D/g, ""),
        address: txt(form, "address", 200),
        maps: url(form, "maps"),
        instagram: txt(form, "instagram", 60).replace(/^@/, ""),
        tiktok: txt(form, "tiktok", 60).replace(/^@/, ""),
        facebook: txt(form, "facebook", 200).replace(/^@/, ""),
        google: url(form, "google"),
      },
    })
    .eq("id", biz.id);
  if (error) await oops(error.message);
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
}

async function Marca({
  params,
}: Pick<PageProps<"/[slug]/admin/marca">, "params">) {
  const { slug } = await params;
  const { biz, owner, supabase } = await requireMember(slug);
  if (!owner) return <NoAccess owner />;
  const b = biz.brand;
  const free = hasFeature(biz, "diseno");
  const { count } = await supabase
    .from("items")
    .select("id", { count: "exact", head: true })
    .eq("business_id", biz.id)
    .eq("kind", "service");
  const ctx = ctxOf(biz, (count ?? 0) > 0);
  const groups = [...new Set(TEXTS.map((d) => d.group))];
  const c = biz.contact;

  return (
    <form action={save.bind(null, slug)} className="max-w-xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="title-grad text-3xl">Mi tienda</h1>
        <SeeStore slug={slug} compact />
      </div>
      <MiTiendaTabs slug={slug} on="marca" vitrina={["trabajos", "studio", "promo"].some((k) => hasFeature(biz, k as "promo"))} />
      <div className="card flex items-center gap-3 p-3 text-[13px] leading-snug">
        <span className="text-2xl">💡</span>
        <span>
          Cada casillero tiene un <b>celular chiquito</b>: la parte <b className="brand">dorada</b> es donde se ve eso en tu tienda. Cambiá, tocá <b>Guardar</b> y después <b>Ver mi tienda</b> para verla como la ven tus clientes.
        </span>
      </div>
      {betaOn(slug) && (
        <BrandWriter
          slug={slug}
          business={biz.id}
          name={biz.name}
          rubro={RUBROS.find((r) => r.slug === biz.brand?.wz?.rubro)?.label ?? ""}
          current={{ headline: biz.brand?.headline, welcome: biz.brand?.welcome, wkpro: biz.brand?.wkpro, about: biz.brand?.studio?.about, ...biz.brand?.texts }}
          reload
        />
      )}
      <FormTabs labels={["🖼️ Fotos", "🎨 Diseño", "✍️ Textos", "📞 Contacto"]}>
        <div className="space-y-3">
          <Spot zone="title" title="Nombre de tu negocio" where="Es el título grande de tu tienda (si no ponés otro en Textos) y el nombre en los mensajes.">
            <Field label="Nombre" name="name" defaultValue={biz.name} required />
          </Spot>
          {hasFeature(biz, "fotos") ? (
            <>
              <Spot zone="logo" title="Tu logo" where="Arriba a la izquierda, al lado del menú, y en el pago y la confirmación. Si no tenés banner, va grande en la portada.">
                <Tip>📐 Cuadrado, <b>1000 × 1000 px</b>. Ideal: <b>PNG con fondo transparente</b>. Si no tenés, con <b>fondo negro</b> (se funde con la tienda). Evitá el fondo blanco: queda un cuadrado blanco.</Tip>
                <ImageUpload label="Subí tu logo" name="logo" businessId={biz.id} folder="marca" defaultValue={b.logo} max={900} wide />
              </Spot>
              <Spot zone="banner" title="Banner (foto de portada)" where="La foto grande de arriba de todo: es tu carta de presentación.">
                <Tip>📐 Ideal <b>1600 × 900 px</b> (horizontal, 16 de ancho por 9 de alto). Ocupa toda la parte de arriba de tu tienda y llega hasta tu nombre. Dejá el nombre, la frase y lo importante <b>en el centro</b>: los costados y la parte de abajo pueden recortarse o fundirse con el fondo. Evitá flyers verticales o banners muy finitos.</Tip>
                <ImageUpload label="Subí tu banner" name="cover" businessId={biz.id} folder="marca" defaultValue={b.cover} max={2200} wide />
              </Spot>
              {free && (
                <>
                  <Spot zone="bg" title="Foto de fondo (opcional)" where="Detrás de toda la tienda, oscurecida para que se lea bien. Si no ponés nada, queda el color de fondo.">
                    <Tip>📐 Vertical, <b>1080 × 1920 px</b>. Usá una <b>textura suave sin texto</b> (mármol, tela, hojas, madera). Se oscurece sola para que se lea todo.</Tip>
                    <ImageUpload label="Subí una foto o textura" name="bgImg" businessId={biz.id} folder="marca" defaultValue={b.bgImg} max={1800} wide />
                    <label className="block space-y-1 text-sm">
                      <span className="muted">Cuánto se oscurece la foto</span>
                      <select name="bgDim" defaultValue={String(b.bgDim ?? 72)} className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]">
                        {[50, 60, 72, 80, 90].map((x) => (
                          <option key={x} value={x}>
                            {x}%{x === 72 ? " (recomendado)" : x <= 60 ? " (se ve más la foto)" : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                    <BgAdvice light={b.theme === "light"} />
                  </Spot>
                  <Spot zone="tab" title="Iconito de la pestaña (opcional)" where="El dibujito chiquito que aparece en la pestaña del navegador y al guardar la tienda en el celular. Si no ponés nada, va tu logo.">
                    <Tip>📐 Cuadrado, <b>512 × 512 px</b>, PNG. Un dibujo simple o tu inicial: las letras chicas no se leen.</Tip>
                    <ImageUpload label="Subí una imagen cuadrada" name="icon" businessId={biz.id} folder="marca" defaultValue={b.icon} max={256} />
                  </Spot>
                </>
              )}
            </>
          ) : (
            <>
              <Spot zone="logo" title="Tu logo" where="Arriba de todo, en el centro.">
                <Field label="Link de la imagen (https)" name="logo" defaultValue={b.logo} />
              </Spot>
              <Spot zone="banner" title="Banner (foto de portada)" where="La foto grande de arriba de todo.">
                <Field label="Link de la imagen (https)" name="cover" defaultValue={b.cover} />
              </Spot>
              {free && (
                <>
                  <input type="hidden" name="bgDim" value={String(b.bgDim ?? 72)} />
                  <Spot zone="bg" title="Foto de fondo (opcional)" where="Detrás de toda la tienda.">
                    <Field label="Link de la imagen (https)" name="bgImg" defaultValue={b.bgImg} />
                  </Spot>
                  <Spot zone="tab" title="Iconito de la pestaña (opcional)" where="En la pestaña del navegador.">
                    <Field label="Link de la imagen (https)" name="icon" defaultValue={b.icon} />
                  </Spot>
                </>
              )}
            </>
          )}
        </div>
        <div className="space-y-3">
          <ThemePicker
            free={free}
            name={biz.name}
            legacy={brandColor(b.primary)}
            initial={{
              palette: b.palette,
              panelPalette: b.panelPalette,
              bg: b.bg,
              font: b.font,
              theme: b.theme,
            }}
          />
          {free && (
            <Spot zone="sections" title="Qué partes se ven y en qué orden" where="Las partes de tu tienda debajo de la portada. Subilas, bajalas o apagalas.">
              <SectionsEditor initial={b.layout} />
            </Spot>
          )}
        </div>
        <div className="space-y-3">
          <p className="muted text-xs">
            Si dejás un casillero vacío, se usa el texto que ves en gris. Cada uno tiene un máximo de letras para que tu tienda se vea prolija.
          </p>
          <Spot zone="title" title="Título grande" where="Las letras grandes de la portada, debajo del logo.">
            <LimitedField label="Título (si lo dejás vacío va el nombre)" name="headline" max={HEADLINE_MAX} defaultValue={b.headline} placeholder={biz.name} />
          </Spot>
          <Spot zone="welcome" title="Texto de bienvenida" where="La frase chica debajo del título grande.">
            <LimitedField label="Bienvenida" name="welcome" max={WELCOME_MAX} defaultValue={b.welcome} placeholder="Belleza y bienestar. Reservá tu turno online en minutos." multiline />
          </Spot>
          {groups.map((g) => (
            <Spot key={g} zone={GROUP_ZONE[g]?.[0] ?? "hero"} title={g} where={GROUP_ZONE[g]?.[1] ?? ""}>
              {TEXTS.filter((d) => d.group === g).map((d) => (
                <LimitedField key={d.key} label={d.label} name={`t_${d.key}`} max={d.max} defaultValue={b.texts?.[d.key]} placeholder={d.def(ctx)} />
              ))}
            </Spot>
          ))}
        </div>
        <div className="space-y-3">
          <Spot zone="redes" title="WhatsApp" where="El botón verde de WhatsApp al final de la tienda. Ahí te escriben tus clientes.">
            <Field label={<><Soc k="wa" size={18} /> Número con código de país, sin espacios</>} name="whatsapp" defaultValue={c.whatsapp} placeholder="5491122334455" inputMode="numeric" />
          </Spot>
          <Spot zone="map" title="Ubicación" where="La parte «Cómo llegar», abajo de los servicios, con el botón para abrir el mapa.">
            <Field label="Dirección" name="address" defaultValue={c.address} placeholder="Av. Corrientes 1234, CABA" />
            <Field label={<><Soc k="maps" size={18} /> Link de Google Maps (opcional)</>} name="maps" defaultValue={c.maps} />
          </Spot>
          <Spot zone="redes" title="Redes sociales" where="Los botones redondos al final de la tienda. Poné solo tu usuario, sin @.">
            <div className="grid grid-cols-2 gap-3">
              <Field label={<><Soc k="ig" size={18} /> Instagram</>} name="instagram" defaultValue={c.instagram} placeholder="tuestudio" />
              <Field label={<><Soc k="tk" size={18} /> TikTok</>} name="tiktok" defaultValue={c.tiktok} placeholder="tuestudio" />
            </div>
            <Field label={<><Soc k="fb" size={18} /> Facebook (usuario o link)</>} name="facebook" defaultValue={c.facebook} />
          </Spot>
          <Spot zone="redes" title="Reseñas en Google" where="El botón «Dejanos tu reseña en Google» en tu tienda, en tu academia y en la tarjeta del turno. También va en el mensaje «Pedir reseña».">
            <Field
              label="⭐ Link de tu negocio en Google para reseñas"
              name="google"
              defaultValue={c.google}
              placeholder="https://g.page/r/..."
              hint="En Google buscá tu negocio, tocá «Pedir opiniones» (o «Compartir perfil») y pegá ese link acá."
            />
          </Spot>
        </div>
      </FormTabs>
      <div className="sticky bottom-24 z-[5] flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Save>💾 Guardar cambios</Save>
        </div>
        <SeeStore slug={slug} compact className="!h-12 bg-[var(--s1)]" />
      </div>
      <p className="muted text-center text-xs">
        «Guardar cambios» guarda las 4 pestañas juntas. «Ver mi tienda» la abre en otra pestaña.
      </p>
    </form>
  );
}
