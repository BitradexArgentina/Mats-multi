import { refreshStore } from "@/lib/business";
import Link from "next/link";
import { FormTabs } from "@/components/form-tabs";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { Field, NoAccess, Save } from "@/components/form";
import { ImageUpload } from "@/components/image-upload";
import { LimitedField } from "@/components/limited-field";
import { hasFeature } from "@/lib/features";
import { HEADLINE_MAX, TEXTS, WELCOME_MAX, ctxOf } from "@/lib/texts";
import { num, requireMember, txt, url } from "@/lib/admin";
import { brandColor } from "@/lib/business";
import { BACKGROUNDS, FONTS, PALETTES, isHex } from "@/lib/themes";

const hexOf = (v: FormDataEntryValue | null) => (isHex(String(v ?? "")) ? String(v).toLowerCase() : undefined);
import { ThemePicker } from "@/components/theme-picker";

const pickKey = (list: { key: string }[], v: FormDataEntryValue | null) =>
  list.some((o) => o.key === v) ? String(v) : "";

export const metadata = { title: "Marca" };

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
  if (!owner) throw new Error("NO_AUTORIZADO");
  const { error } = await supabase
    .from("businesses")
    .update({
      name: txt(form, "name", 80) || biz.name,
      brand: {
        ...biz.brand,
        logo: url(form, "logo"),
        cover: url(form, "cover"),
        bgImg: url(form, "bgImg"),
        bgDim: Math.round(num(form, "bgDim", 30, 95, 72)),
        palette: pickKey(PALETTES, form.get("palette")) || hexOf(form.get("palette")) || biz.brand.palette,
        panelPalette: pickKey(PALETTES, form.get("panelPalette")) || hexOf(form.get("panelPalette")),
        bg: pickKey(BACKGROUNDS, form.get("bg")) || hexOf(form.get("bg")) || "negro",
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
      },
    })
    .eq("id", biz.id);
  if (error) throw new Error(error.message);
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
      <h1 className="title-grad text-3xl">Marca</h1>
      {["trabajos", "studio", "promo"].some((k) =>
        hasFeature(biz, k as "promo"),
      ) && (
        <Link
          href={`/${slug}/admin/vidriera`}
          className="card flex items-center justify-between p-3.5 text-sm"
        >
          <span>
            <b className="block">🖼️ Vidriera</b>
            <span className="muted">
              Carrusel de trabajos, página del studio y promo emergente
            </span>
          </span>
          <span className="brand">→</span>
        </Link>
      )}
      <FormTabs labels={["🎨 Estilo", "✍️ Textos", "📞 Contacto"]}>
        <div className="space-y-4">
          <Field
            label="Nombre del negocio"
            name="name"
            defaultValue={biz.name}
            required
          />
          {hasFeature(biz, "fotos") ? (
            <>
              <ImageUpload
                label="Logo"
                name="logo"
                businessId={biz.id}
                folder="marca"
                defaultValue={b.logo}
                max={900}
                wide
              />
              <ImageUpload
                label="Banner de portada (horizontal, se funde con el fondo)"
                name="cover"
                businessId={biz.id}
                folder="marca"
                defaultValue={b.cover}
                max={2200}
                wide
              />
              <ImageUpload
                label="Foto o textura de fondo de la tienda (opcional)"
                name="bgImg"
                businessId={biz.id}
                folder="marca"
                defaultValue={b.bgImg}
                max={1800}
                wide
              />
            </>
          ) : (
            <>
              <Field
                label="Logo (URL https)"
                name="logo"
                defaultValue={b.logo}
              />
              <Field
                label="Banner de portada (URL https)"
                name="cover"
                defaultValue={b.cover}
              />
              <Field
                label="Foto o textura de fondo (URL https, opcional)"
                name="bgImg"
                defaultValue={b.bgImg}
              />
            </>
          )}
          <label className="block space-y-1 text-sm">
            <span className="muted">Si usás foto de fondo: cuánto se oscurece (para que se lea todo)</span>
            <select name="bgDim" defaultValue={String(b.bgDim ?? 72)} className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]">
              {[50, 60, 72, 80, 90].map((x) => (
                <option key={x} value={x}>
                  {x}%{x === 72 ? " (recomendado)" : x <= 60 ? " (se ve más la foto)" : ""}
                </option>
              ))}
            </select>
          </label>
          <ThemePicker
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
        </div>
        <div className="space-y-4">
          <h2 className="pt-2 font-semibold">Textos de tu tienda</h2>
          <p className="muted text-xs">
            Cada texto tiene un máximo de letras para que tu tienda se vea
            siempre prolija. Si dejás uno vacío, se usa el texto que ves en
            gris.
          </p>
          <LimitedField
            label="Título grande (si lo dejás vacío va el nombre)"
            name="headline"
            max={HEADLINE_MAX}
            defaultValue={b.headline}
            placeholder={biz.name}
          />
          <LimitedField
            label="Texto de bienvenida"
            name="welcome"
            max={WELCOME_MAX}
            defaultValue={b.welcome}
            placeholder="Belleza y bienestar. Reservá tu turno online en minutos."
            multiline
          />
          {groups.map((g) => (
            <fieldset key={g} className="card space-y-3 p-3">
              <legend className="eyebrow px-1">{g}</legend>
              {TEXTS.filter((d) => d.group === g).map((d) => (
                <LimitedField
                  key={d.key}
                  label={d.label}
                  name={`t_${d.key}`}
                  max={d.max}
                  defaultValue={b.texts?.[d.key]}
                  placeholder={d.def(ctx)}
                />
              ))}
            </fieldset>
          ))}
        </div>
        <div className="space-y-4">
          <h2 className="pt-2 font-semibold">Contacto</h2>
          <Field
            label="WhatsApp (con código de país)"
            name="whatsapp"
            defaultValue={c.whatsapp}
            placeholder="5491122334455"
          />
          <Field label="Dirección" name="address" defaultValue={c.address} />
          <Field
            label="Link de Google Maps"
            name="maps"
            defaultValue={c.maps}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Instagram"
              name="instagram"
              defaultValue={c.instagram}
            />
            <Field label="TikTok" name="tiktok" defaultValue={c.tiktok} />
          </div>
        </div>
      </FormTabs>
      <div className="sticky bottom-24 z-[5]">
        <Save />
      </div>
      <p className="muted text-center text-xs">
        «Guardar» guarda las 3 pestañas juntas.
      </p>
    </form>
  );
}
