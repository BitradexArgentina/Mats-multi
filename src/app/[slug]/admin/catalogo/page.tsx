import { refreshStore } from "@/lib/business";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Area, Check, Field, NoAccess, Save } from "@/components/form";
import { ImageUpload } from "@/components/image-upload";
import { hasFeature } from "@/lib/features";
import { num, requireMember, txt, url } from "@/lib/admin";
import { formatDuration, formatPrice } from "@/lib/format";
import type { Item, Staff } from "@/types/db";

export const metadata = { title: "Catálogo" };

export default function Page({
  params,
  searchParams,
}: PageProps<"/[slug]/admin/catalogo">) {
  return (
    <Suspense>
      <Catalogo params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function save(slug: string, id: string | null, form: FormData) {
  "use server";
  const { biz, supabase, member, can } = await requireMember(slug);
  if (!member || !can("servicios")) throw new Error("NO_AUTORIZADO");
  const kind = form.get("kind") === "product" ? "product" : "service";
  const image = url(form, "image");
  const image2 = url(form, "image2");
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
    duration_min:
      kind === "service" ? num(form, "duration_min", 5, 600, 60) : null,
    deposit_pct:
      kind === "service" && depRaw !== ""
        ? num(form, "deposit_pct", 0, 100, 30)
        : null,
    stock:
      kind === "product" && stockRaw !== ""
        ? num(form, "stock", 0, 1e6, 0)
        : null,
    media: [image, image2].filter(Boolean).map((u) => ({ url: u as string, type: "image" as const })),
    active: form.get("active") === "on",
    sort: num(form, "sort", -1e6, 1e6, 0),
    staff_id: kind === "service" ? txt(form, "staff_id", 40) || null : null,
    ...(hasFeature(biz, "retoque")
      ? { retouch_days: kind === "service" && txt(form, "retouch_days", 4) !== "" ? num(form, "retouch_days", 1, 365, 21) : null }
      : {}),
  } satisfies Partial<Item>;
  const q = id
    ? supabase.from("items").update(row).eq("id", id).eq("business_id", biz.id)
    : supabase.from("items").insert(row);
  const { error } = await q;
  if (error) {
    if (error.message.includes("LIMITE_SERVICIOS"))
      redirect(`/${slug}/admin/catalogo?error=limite`);
    throw new Error(error.message);
  }
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
  redirect(`/${slug}/admin/catalogo`);
}

async function remove(slug: string, id: string) {
  "use server";
  const { biz, supabase, member, can } = await requireMember(slug);
  if (!member || !can("servicios")) throw new Error("NO_AUTORIZADO");
  // Los turnos y pedidos guardan una copia del servicio, así que borrar no rompe el historial.
  const { error } = await supabase
    .from("items")
    .delete()
    .eq("id", id)
    .eq("business_id", biz.id);
  if (error) throw new Error(error.message);
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
  redirect(`/${slug}/admin/catalogo`);
}

/** Alta o edición de un profesional (el máximo lo fija Mats desde el panel maestro). */
async function saveStaff(slug: string, id: string | null, form: FormData) {
  "use server";
  const { biz, supabase, member, can } = await requireMember(slug);
  if (!member || !can("servicios")) throw new Error("NO_AUTORIZADO");
  const name = txt(form, "name", 60);
  if (!name) redirect(`/${slug}/admin/catalogo`);
  const active = id ? form.get("active") === "on" : true;
  const { error } = id
    ? await supabase
        .from("staff")
        .update({ name, active })
        .eq("id", id)
        .eq("business_id", biz.id)
    : await supabase
        .from("staff")
        .insert({ business_id: biz.id, name, active });
  if (error) {
    if (error.message.includes("LIMITE_PROFESIONALES"))
      redirect(`/${slug}/admin/catalogo?error=pros#equipo`);
    throw new Error(error.message);
  }
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
  redirect(`/${slug}/admin/catalogo#equipo`);
}

async function Catalogo({
  params,
  searchParams,
}: Pick<PageProps<"/[slug]/admin/catalogo">, "params" | "searchParams">) {
  const { slug } = await params;
  const sp = await searchParams;
  const editId = typeof sp.editar === "string" ? sp.editar : null;
  const { biz, supabase, member, can } = await requireMember(slug);
  if (!member || !can("servicios")) return <NoAccess />;

  const { data: items } = await supabase
    .from("items")
    .select("*")
    .eq("business_id", biz.id)
    .order("sort")
    .order("created_at", { ascending: false });
  const { data: staffRows } = await supabase
    .from("staff")
    .select("*")
    .eq("business_id", biz.id)
    .order("sort")
    .order("created_at");
  const staff = (staffRows ?? []) as Staff[];
  const maxStaff = biz.max_staff ?? 1;
  const activeStaff = staff.filter((x) => x.active).length;
  const atLimit =
    biz.max_items != null && (items ?? []).length >= biz.max_items;
  const editing =
    editId === "nuevo" ? null : (items ?? []).find((i) => i.id === editId);
  const showForm = editId === "nuevo" || Boolean(editing);

  if (showForm) {
    const it = editing;
    return (
      <form
        action={save.bind(null, slug, it?.id ?? null)}
        className="max-w-xl space-y-4"
      >
        <h1 className="title-grad text-3xl">
          {it ? "Editar" : "Nuevo"} servicio o producto
        </h1>
        <label className="block space-y-1 text-sm">
          <span className="muted">Tipo</span>
          <select
            name="kind"
            defaultValue={it?.kind ?? "service"}
            className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] text-[var(--ink)] p-2.5"
          >
            <option value="service">Servicio con turno</option>
            <option value="product">Producto</option>
          </select>
        </label>
        <Field label="Nombre" name="name" defaultValue={it?.name} required />
        <Field
          label="Categoría"
          name="category"
          defaultValue={it?.category}
          placeholder="Pestañas, Cejas, Uñas…"
        />
        <Field label="Frase corta" name="short" defaultValue={it?.short} />
        <Area label="Descripción" name="descr" defaultValue={it?.descr} />
        <p className="text-xs muted">
          Para secciones desplegables escribí una línea que empiece con ## y el
          título, por ejemplo “## Qué incluye”, “## Antes del turno”, “##
          Cuidados después”.
        </p>
        {hasFeature(biz, "fotos") ? (
          <div className="space-y-3">
            <p className="text-[12.5px] text-[var(--soft)]">
              Hasta 2 fotos por servicio. Ideal cuadradas de 1080 × 1080 px, fotos reales de tu trabajo con buena luz. Se achican solas para que tu tienda cargue rápido.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <ImageUpload label="Foto 1 (la principal)" name="image" businessId={biz.id} folder="items" max={1080} defaultValue={it?.media[0]?.url} />
              <ImageUpload label="Foto 2 (opcional)" name="image2" businessId={biz.id} folder="items" max={1080} defaultValue={it?.media[1]?.url} />
            </div>
          </div>
        ) : (
          <Field
            label="Foto (URL https)"
            name="image"
            defaultValue={it?.media[0]?.url}
          />
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="Precio"
            name="price"
            type="number"
            defaultValue={it?.price}
            min={0}
            required
          />
          <Field
            label="Precio anterior (tachado)"
            name="old_price"
            type="number"
            defaultValue={it?.old_price || ""}
            min={0}
          />
          <Field
            label="Duración en minutos (servicios)"
            name="duration_min"
            type="number"
            defaultValue={it?.duration_min ?? 60}
            min={5}
          />
          <Field
            label="Seña propia en % (vacío = la del negocio)"
            name="deposit_pct"
            type="number"
            defaultValue={it?.deposit_pct}
            min={0}
            max={100}
          />
          {hasFeature(biz, "retoque") && (
            <Field
              label="💅 Retoque cada cuántos días (vacío = no lleva)"
              name="retouch_days"
              type="number"
              defaultValue={it?.retouch_days ?? ""}
              min={1}
              max={365}
            />
          )}
          <Field
            label="Stock (productos, vacío = sin límite)"
            name="stock"
            type="number"
            defaultValue={it?.stock}
            min={0}
          />
          <Field
            label="Orden"
            name="sort"
            type="number"
            defaultValue={it?.sort ?? 0}
          />
        </div>
        {staff.length > 0 && (
          <label className="block space-y-1 text-sm">
            <span className="muted">Profesional que hace este servicio</span>
            <select
              name="staff_id"
              defaultValue={it?.staff_id ?? ""}
              className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] text-[var(--ink)] p-2.5"
            >
              <option value="">Agenda general (ocupa a todo el equipo)</option>
              {staff.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                  {x.active ? "" : " (inactivo)"}
                </option>
              ))}
            </select>
            <small className="block muted">
              Cada profesional tiene su propia agenda: dos servicios de
              profesionales distintos se pueden reservar a la misma hora.
            </small>
          </label>
        )}
        <Check
          label="Visible en la tienda"
          name="active"
          defaultChecked={it?.active ?? true}
        />
        <div className="flex flex-wrap gap-3">
          <Save>{it ? "Guardar cambios" : "Crear"}</Save>
          <Link
            href={`/${slug}/admin/catalogo`}
            className="btn btn-outline !w-auto px-5"
          >
            Cancelar
          </Link>
        </div>
        {it && (
          <button
            formAction={remove.bind(null, slug, it.id)}
            className="text-sm text-red-400 underline"
          >
            Borrar
          </button>
        )}
      </form>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="title-grad text-3xl">Servicios</h1>
        {atLimit ? (
          <span className="muted text-xs">Llegaste al máximo</span>
        ) : (
          <Link
            href={`/${slug}/admin/catalogo?editar=nuevo`}
            className="btn btn-primary !w-auto !min-h-9 px-5 !text-sm"
          >
            Agregar
          </Link>
        )}
      </div>
      {biz.max_items != null && (
        <p className="card p-3 text-sm">
          Cargaste{" "}
          <b className="brand">
            {(items ?? []).length} de {biz.max_items}
          </b>{" "}
          servicios y productos que permite tu plan.
        </p>
      )}
      {sp.error === "limite" && (
        <p className="card p-3 text-sm text-red-300">
          Llegaste al máximo de servicios de tu plan. Borrá uno o pedí ampliar
          tu plan.
        </p>
      )}
      {(items ?? []).length === 0 && (
        <p className="text-sm muted">Todavía no cargaste servicios.</p>
      )}
      <ul className="space-y-2">
        {(items ?? []).map((i) => (
          <li key={i.id}>
            <Link
              href={`/${slug}/admin/catalogo?editar=${i.id}`}
              className="flex items-center justify-between gap-3 card !rounded-xl p-3 text-sm"
            >
              <span>
                <b>{i.name}</b>{" "}
                {!i.active && <span className="muted">(oculto)</span>}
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

      <div id="equipo" className="scroll-mt-4 space-y-3 pt-4">
        <div className="flex items-end justify-between">
          <h2 className="title-grad text-2xl">Profesionales</h2>
          <span className="muted text-xs">
            {activeStaff} de {maxStaff} activos
          </span>
        </div>
        <p className="muted text-xs">
          Cada servicio se asigna a un profesional y cada uno tiene su agenda.
          Si no cargás ninguno, todo funciona como una sola agenda.
        </p>
        {sp.error === "pros" && (
          <p className="card p-3 text-sm text-red-300">
            Tu plan permite {maxStaff}{" "}
            {maxStaff === 1 ? "profesional activo" : "profesionales activos"}.
            Desactivá uno o pedí ampliar tu plan.
          </p>
        )}
        {staff.map((x) => (
          <form
            key={x.id}
            action={saveStaff.bind(null, slug, x.id)}
            className="card flex flex-wrap items-center gap-2 !rounded-xl p-3"
          >
            <input
              name="name"
              defaultValue={x.name}
              required
              maxLength={60}
              className="min-w-0 flex-1 rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2 text-sm text-[var(--ink)]"
            />
            <label className="flex items-center gap-1.5 text-xs">
              <input
                type="checkbox"
                name="active"
                defaultChecked={x.active}
                className="h-4 w-4 accent-[var(--pk)]"
              />
              Activo
            </label>
            <button className="chip !h-9">Guardar</button>
          </form>
        ))}
        {activeStaff < maxStaff && (
          <form
            action={saveStaff.bind(null, slug, null)}
            className="flex gap-2"
          >
            <input
              name="name"
              required
              maxLength={60}
              placeholder="Nombre del profesional"
              className="min-w-0 flex-1 rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-sm text-[var(--ink)]"
            />
            <button className="btn btn-primary !min-h-11 !w-auto px-5 !text-sm">
              Sumar
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
