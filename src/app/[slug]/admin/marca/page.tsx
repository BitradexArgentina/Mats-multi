import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { Area, Field, NoAccess, Save } from "@/components/form";
import { ImageUpload } from "@/components/image-upload";
import { hasFeature } from "@/lib/features";
import { color, requireMember, txt, url } from "@/lib/admin";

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
        logo: url(form, "logo"),
        cover: url(form, "cover"),
        primary: color(form, "primary"),
        accent: color(form, "accent"),
        theme: form.get("theme") === "light" ? "light" : "dark",
        headline: txt(form, "headline", 80),
        welcome: txt(form, "welcome", 400),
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
}

async function Marca({
  params,
}: Pick<PageProps<"/[slug]/admin/marca">, "params">) {
  const { slug } = await params;
  const { biz, owner } = await requireMember(slug);
  if (!owner) return <NoAccess owner />;
  const b = biz.brand;
  const c = biz.contact;

  return (
    <form action={save.bind(null, slug)} className="max-w-xl space-y-4">
      <h1 className="title-grad text-3xl">Marca</h1>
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
        </>
      ) : (
        <>
          <Field label="Logo (URL https)" name="logo" defaultValue={b.logo} />
          <Field
            label="Banner de portada (URL https)"
            name="cover"
            defaultValue={b.cover}
          />
        </>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Color principal"
          name="primary"
          type="color"
          defaultValue={b.primary ?? "#c084fc"}
        />
        <Field
          label="Color secundario"
          name="accent"
          type="color"
          defaultValue={b.accent ?? "#f0abfc"}
        />
      </div>
      <label className="block space-y-1 text-sm">
        <span className="muted">Tema</span>
        <select
          name="theme"
          defaultValue={b.theme ?? "dark"}
          className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] text-[var(--ink)] p-2.5"
        >
          <option value="dark">Oscuro</option>
          <option value="light">Claro</option>
        </select>
      </label>
      <Field
        label="Frase principal (ej: Tu mirada, nuestro arte)"
        name="headline"
        defaultValue={b.headline}
      />
      <Area
        label="Texto de bienvenida"
        name="welcome"
        defaultValue={b.welcome}
      />
      <h2 className="pt-2 font-semibold">Contacto</h2>
      <Field
        label="WhatsApp (con código de país)"
        name="whatsapp"
        defaultValue={c.whatsapp}
        placeholder="5491122334455"
      />
      <Field label="Dirección" name="address" defaultValue={c.address} />
      <Field label="Link de Google Maps" name="maps" defaultValue={c.maps} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Instagram" name="instagram" defaultValue={c.instagram} />
        <Field label="TikTok" name="tiktok" defaultValue={c.tiktok} />
      </div>
      <Save />
    </form>
  );
}
