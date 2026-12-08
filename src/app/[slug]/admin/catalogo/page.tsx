import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Area, Check, Field, NoAccess, Save } from "@/components/form";
import { ImageUpload } from "@/components/image-upload";
import { hasFeature } from "@/lib/features";
import { num, requireMember, txt, url } from "@/lib/admin";
import { formatDuration, formatPrice } from "@/lib/format";
import type { Item } from "@/types/db";

export const metadata = { title: "Catálogo" };

export default function Page({ params, searchParams }: PageProps<"/[slug]/admin/catalogo">) {
  return (
    <Suspense>
      <Catalogo params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function save(slug: string, id: string | null, form: FormData) {
  "use server";
  const { biz, supabase, member } = await requireMember(slug);
  if (!member) throw new Error("NO_AUTORIZADO");
  const kind = form.get("kind") === "product" ? "product" : "service";
  const image = url(form, "image");
  const depRaw = txt(form, "deposit_pct", 5);
  const stockRaw = txt(form, "stock", 6);
  const row = {
    business_id: biz.id,
    kind,
    name: txt(form, "name", 120) || "Sin nombre",
    category: txt(form, "category", 40) || "General",
    short: txt(form, "short", 120),
    descr: txt(form, "descr", 2000),
    price: num(form, "price", 0, 1e9, 0),
    old_price: num(form, "old_price", 0, 1e9, 0),
    duration_min: kind === "service" ? num(form, "duration_min", 5, 600, 60) : null,
    deposit_pct: kind === "service" && depRaw !== "" ? num(form, "deposit_pct", 0, 100, 30) : null,
    stock: kind === "product" && stockRaw !== "" ? num(form, "stock", 0, 1e6, 0) : null,
    media: image ? [{ url: image, type: "image" as const }] : [],
    active: form.get("active") === "on",
    sort: num(form, "sort", -1e6, 1e6, 0),
  } satisfies Partial<Item>;
  const q = id
    ? supabase.from("items").update(row).eq("id", id).eq("business_id", biz.id)
    : supabase.from("items").insert(row);
  const { error } = await q;
  if (error) throw new Error(error.message);
  revalidatePath(`/${slug}`, "layout");
  redirect(`/${slug}/admin/catalogo`);
}

async function remove(slug: string, id: string) {
  "use server";
  const { biz, supabase, member } = await requireMember(slug);
  if (!member) throw new Error("NO_AUTORIZADO");
  // Los turnos y pedidos guardan una copia del servicio, así que borrar no rompe el historial.
  const { error } = await supabase.from("items").delete().eq("id", id).eq("business_id", biz.id);
  if (error) throw new Error(error.message);
  revalidatePath(`/${slug}`, "layout");
  redirect(`/${slug}/admin/catalogo`);
}

async function Catalogo({
  params,
  searchParams,
}: Pick<PageProps<"/[slug]/admin/catalogo">, "params" | "searchParams">) {
  const { slug } = await params;
  const sp = await searchParams;
  const editId = typeof sp.editar === "string" ? sp.editar : null;
  const { biz, supabase, member } = await requireMember(slug);
  if (!member) return <NoAccess />;

  const { data: items } = await supabase
    .from("items")
    .select("*")
    .eq("business_id", biz.id)
    .order("sort")
    .order("created_at", { ascending: false });
  const editing = editId === "nuevo" ? null : (items ?? []).find((i) => i.id === editId);
  const showForm = editId === "nuevo" || Boolean(editing);

  if (showForm) {
    const it = editing;
    return (
      <form action={save.bind(null, slug, it?.id ?? null)} className="max-w-xl space-y-4">
        <h1 className="title-grad text-3xl">{it ? "Editar" : "Nuevo"} servicio o producto</h1>
        <label className="block space-y-1 text-sm">
          <span className="muted">Tipo</span>
          <select name="kind" defaultValue={it?.kind ?? "service"} className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] text-[var(--ink)] p-2.5">
            <option value="service">Servicio con turno</option>
            <option value="product">Producto</option>
          </select>
        </label>
        <Field label="Nombre" name="name" defaultValue={it?.name} required />
        <Field label="Categoría" name="category" defaultValue={it?.category} placeholder="Pestañas, Cejas, Uñas…" />
        <Field label="Frase corta" name="short" defaultValue={it?.short} />
        <Area label="Descripción" name="descr" defaultValue={it?.descr} />
        <p className="text-xs muted">
          Para secciones desplegables escribí una línea que empiece con ## y el título, por ejemplo “## Qué incluye”, “## Antes del turno”, “## Cuidados después”.
        </p>
        {hasFeature(biz, "fotos") ? (
          <ImageUpload label="Foto del servicio o producto" name="image" businessId={biz.id} folder="items" defaultValue={it?.media[0]?.url} />
        ) : (
          <Field label="Foto (URL https)" name="image" defaultValue={it?.media[0]?.url} />
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Precio" name="price" type="number" defaultValue={it?.price} min={0} required />
          <Field label="Precio anterior (tachado)" name="old_price" type="number" defaultValue={it?.old_price || ""} min={0} />
          <Field label="Duración en minutos (servicios)" name="duration_min" type="number" defaultValue={it?.duration_min ?? 60} min={5} />
          <Field label="Seña propia en % (vacío = la del negocio)" name="deposit_pct" type="number" defaultValue={it?.deposit_pct} min={0} max={100} />
          <Field label="Stock (productos, vacío = sin límite)" name="stock" type="number" defaultValue={it?.stock} min={0} />
          <Field label="Orden" name="sort" type="number" defaultValue={it?.sort ?? 0} />
        </div>
        <Check label="Visible en la tienda" name="active" defaultChecked={it?.active ?? true} />
        <div className="flex flex-wrap gap-3">
          <Save>{it ? "Guardar cambios" : "Crear"}</Save>
          <Link href={`/${slug}/admin/catalogo`} className="btn btn-outline !w-auto px-5">
            Cancelar
          </Link>
        </div>
        {it && (
          <button formAction={remove.bind(null, slug, it.id)} className="text-sm text-red-400 underline">
            Borrar
          </button>
        )}
      </form>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="title-grad text-3xl">Catálogo</h1>
        <Link
          href={`/${slug}/admin/catalogo?editar=nuevo`}
          className="btn btn-primary !w-auto !min-h-9 px-5 !text-sm"
        >
          Agregar
        </Link>
      </div>
      {(items ?? []).length === 0 && <p className="text-sm muted">Todavía no cargaste servicios.</p>}
      <ul className="space-y-2">
        {(items ?? []).map((i) => (
          <li key={i.id}>
            <Link
              href={`/${slug}/admin/catalogo?editar=${i.id}`}
              className="flex items-center justify-between gap-3 card !rounded-xl p-3 text-sm"
            >
              <span>
                <b>{i.name}</b> {!i.active && <span className="muted">(oculto)</span>}
                <span className="block muted">
                  {i.category}
                  {i.duration_min ? ` · ${formatDuration(i.duration_min)}` : ""}
                </span>
              </span>
              <b>{formatPrice(Number(i.price), biz.currency)}</b>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
