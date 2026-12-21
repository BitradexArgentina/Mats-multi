import { oops } from "@/lib/oops";
import { refreshStore } from "@/lib/business";
import Link from "next/link";
import { PricePhoto } from "@/components/price-photo";
import { photoOn } from "@/lib/price-photo";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Area, Check, Field, NoAccess, Save } from "@/components/form";
import { ImageUpload } from "@/components/image-upload";
import { hasFeature } from "@/lib/features";
import { num, requireMember, txt, url } from "@/lib/admin";
import { formatDuration, formatPrice } from "@/lib/format";
import type { DaySchedule, Item, Staff } from "@/types/db";
import { cfg } from "@/lib/slots";
import { StaffNameTip, StaffPick } from "./staff-pick";
import { SHEET, readSheet, writeSheet } from "@/lib/sections";

export const metadata = { title: "Catálogo" };

const DN = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
/** «Lun a Vie 09:00 a 18:00» con el horario propio de la persona. */
function daysText(x: Staff) {
  const d = x.hours?.days;
  if (!d) return "";
  const on = ["1", "2", "3", "4", "5", "6", "0"].filter((k) => d[k as keyof typeof d]?.on);
  if (!on.length) return "sin días cargados";
  const h = new Set(on.map((k) => `${d[k as keyof typeof d]!.from} a ${d[k as keyof typeof d]!.to}`));
  return `${on.map((k) => DN[Number(k)]).join(", ")}${h.size === 1 ? ` · ${[...h][0]}` : ""}`;
}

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
  if (!member || !can("servicios")) await oops("NO_AUTORIZADO");
  const kind = form.get("kind") === "product" ? "product" : "service";
  const back = `/${slug}/admin/catalogo?editar=${id ?? "nuevo"}`;
  // Cada servicio tiene su profesional fijo (como Luciana): se elige uno o se carga uno nuevo con sus días y horario.
  let staffId: string | null = null;
  if (kind === "service") {
    const pick = txt(form, "staff_id", 40);
    if (pick === "new") {
      const name = txt(form, "new_name", 60);
      const from = /^\d{2}:\d{2}$/.test(txt(form, "new_from", 5)) ? txt(form, "new_from", 5) : "09:00";
      const to = /^\d{2}:\d{2}$/.test(txt(form, "new_to", 5)) ? txt(form, "new_to", 5) : "18:00";
      const days: Record<string, DaySchedule> = {};
      for (const k of ["0", "1", "2", "3", "4", "5", "6"]) days[k] = { on: form.get(`nd${k}`) === "on" && to > from, from, to };
      if (!name) redirect(`${back}&error=pro_nombre`);
      if (!Object.values(days).some((d) => d.on)) redirect(`${back}&error=pro_dias`);
      const { data: nw, error: se } = await supabase.from("staff").insert({ business_id: biz.id, name, active: true, hours: { days, off: [] } }).select("id").single();
      if (se) redirect(`${back}&error=${se.message.includes("LIMITE_PROFESIONALES") ? "pros" : "pro_error"}`);
      staffId = nw!.id;
    } else if (pick) staffId = pick;
    else redirect(`${back}&error=pro_falta`);
  }
  // Fotos: tantas como Mats le habilita a esta tienda (por defecto 2).
  const maxPhotos = Math.min(8, Math.max(1, biz.max_photos ?? 2));
  const images = Array.from({ length: maxPhotos }, (_, i) => url(form, i ? `image${i + 1}` : "image"));
  const depRaw = txt(form, "deposit_pct", 5);
  const stockRaw = txt(form, "stock", 6);
  const row = {
    business_id: biz.id,
    kind,
    name: txt(form, "name", 120) || "Sin nombre",
    category: txt(form, "category", 40) || "General",
    short: txt(form, "short", 120),
    // Descripción + ficha completa (qué incluye, antes, después…) en un solo texto con secciones «##».
    descr: writeSheet(txt(form, "descr", 2000), Object.fromEntries(SHEET.map((f) => [f.k, txt(form, `sx_${f.k}`, 600)]))),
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
    media: images.filter(Boolean).map((u) => ({ url: u as string, type: "image" as const })),
    active: form.get("active") === "on",
    sort: num(form, "sort", -1e6, 1e6, 0),
    staff_id: staffId,
    // Otros profesionales que también lo hacen (el cliente elige con quién).
    staff_more: kind === "service" ? [...new Set(form.getAll("staff_more").map(String))].filter((x) => /^[0-9a-f-]{36}$/.test(x) && x !== staffId).slice(0, 30) : [],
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
    if (error.message.includes("LIMITE_FOTOS")) redirect(`/${slug}/admin/catalogo?error=fotos`);
    await oops(error.message);
  }
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
  redirect(`/${slug}/admin/catalogo`);
}

async function remove(slug: string, id: string) {
  "use server";
  const { biz, supabase, member, can } = await requireMember(slug);
  if (!member || !can("servicios")) await oops("NO_AUTORIZADO");
  // Los turnos y pedidos guardan una copia del servicio, así que borrar no rompe el historial.
  const { error } = await supabase
    .from("items")
    .delete()
    .eq("id", id)
    .eq("business_id", biz.id);
  if (error) await oops(error.message);
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
  redirect(`/${slug}/admin/catalogo`);
}

/** Alta o edición de un profesional (el máximo lo fija Mats desde el panel maestro). */
async function saveStaff(slug: string, id: string | null, form: FormData) {
  "use server";
  const { biz, supabase, member, can } = await requireMember(slug);
  if (!member || !can("servicios")) await oops("NO_AUTORIZADO");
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
    await oops(error.message);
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
  const { data: maxRpc } = await supabase.rpc("biz_max_staff", { p_biz: biz.id });
  const maxStaff = Number(maxRpc ?? biz.max_staff ?? 1);
  const activeStaff = staff.filter((x) => x.active).length;
  // Límite según el plan + adicionales (o el fijo que puso Mats). Cuentan solo los visibles.
  const { data: limRpc } = await supabase.rpc("biz_max_items", { p_biz: biz.id });
  const maxItems = limRpc ?? biz.max_items ?? null;
  const shown = (items ?? []).filter((i) => i.active).length;
  const atLimit = maxItems != null && shown >= maxItems;
  const editing =
    editId === "nuevo" ? null : (items ?? []).find((i) => i.id === editId);
  const showForm = editId === "nuevo" || Boolean(editing);

  if (showForm) {
    const it = editing;
    const sx = readSheet(it?.descr);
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
        <Area label="Descripción" name="descr" defaultValue={sx.text} />
        <details open={Object.values(sx.sheet).some(Boolean)} className="rounded-xl border border-[var(--gold-line)] bg-[var(--s1)] p-3 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-2">
            <span className="text-lg">💅</span>
            <span className="min-w-0 flex-1">
              <b className="block text-[14.5px]">Ficha completa del servicio (opcional)</b>
              <small className="muted">Qué incluye, cómo venir y cómo cuidarse después</small>
            </span>
            <span className="text-lg text-[var(--pk)]">⌄</span>
          </summary>
          <div className="mt-3 space-y-3">
            <p className="rounded-lg bg-black/25 p-2.5 text-[12.5px] leading-relaxed text-[var(--soft)]">
              <b className="text-[var(--ink)]">Para qué sirve:</b> tu cliente llega sabiendo qué incluye el servicio y cómo prepararse. Te ahorra preguntas por WhatsApp, evita turnos perdidos (por ejemplo, alguien que viene maquillado o que no puede hacérselo) y da confianza para reservar. 📍 Se ve en la ficha del servicio, cada punto en un desplegable. Lo que dejes vacío no aparece.
            </p>
            {SHEET.map((f) => (
              <label key={f.k} className="block space-y-1 text-sm">
                <span className="muted">{f.t}</span>
                <textarea name={`sx_${f.k}`} maxLength={600} rows={2} defaultValue={sx.sheet[f.k] ?? ""} placeholder={f.ph} className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)] outline-none focus:border-[var(--pk)]" />
              </label>
            ))}
          </div>
        </details>
        {hasFeature(biz, "fotos") ? (
          <div className="space-y-3">
            <p className="text-[12.5px] text-[var(--soft)]">
              {(biz.max_photos ?? 2) === 1 ? "1 foto" : `Hasta ${Math.min(8, biz.max_photos ?? 2)} fotos`} por producto o servicio. Ideal cuadradas de 1080 × 1080 px, fotos reales de tu trabajo con buena luz. Se achican solas para que tu tienda cargue rápido. 📍 Se ven en la tienda: la primera en la lista y todas en la ficha del servicio.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {Array.from({ length: Math.min(8, Math.max(1, biz.max_photos ?? 2)) }, (_, i) => (
                <ImageUpload key={i} label={i ? `Foto ${i + 1} (opcional)` : "Foto 1 (la principal)"} name={i ? `image${i + 1}` : "image"} businessId={biz.id} folder="items" max={1080} defaultValue={it?.media[i]?.url} />
              ))}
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
        {(it?.kind ?? "service") === "service" && (
          <>
            {typeof sp.error === "string" && sp.error.startsWith("pro") && (
              <p className="card border-red-400/40 p-3 text-sm text-red-300">
                {sp.error === "pro_falta"
                  ? "Elegí quién da este servicio."
                  : sp.error === "pro_nombre"
                    ? "Escribí el nombre de la persona que da el servicio."
                    : sp.error === "pro_dias"
                      ? "Marcá al menos un día de atención."
                      : sp.error === "pros"
                        ? `Tu plan permite ${maxStaff} ${maxStaff === 1 ? "profesional activo" : "profesionales activos"}. Elegí uno del equipo o pedí ampliar tu plan.`
                        : "No pudimos guardar a la persona. Probá de nuevo."}
              </p>
            )}
            <StaffPick
              staff={staff.map((x) => ({ id: x.id, name: x.name, active: x.active, days: daysText(x) }))}
              current={it?.staff_id}
              more={it?.staff_more ?? []}
              canAdd={activeStaff < maxStaff}
              store={cfg(biz.booking).days}
              configHref={`/${slug}/admin/agenda?s=config`}
            />
          </>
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
      {maxItems != null && (
        <p className="card p-3 text-sm">
          Tenés{" "}
          <b className="brand">
            {shown} de {maxItems}
          </b>{" "}
          servicios y productos visibles que permite tu plan. Lo que ocultás no cuenta.
        </p>
      )}
      {!atLimit && photoOn(biz.slug) && <PricePhoto business={biz.id} photos={hasFeature(biz, "fotos")} maxPhotos={biz.max_photos} rubro={biz.brand?.wz?.rubro ?? ""} />}
      {sp.error === "fotos" && <p className="card p-3 text-sm text-red-300">Cargaste más fotos de las que permite tu plan. Sacá alguna y guardá de nuevo.</p>}
      {sp.error === "limite" && (
        <p className="card p-3 text-sm text-red-300">
          Llegaste al máximo de servicios de tu plan. Borrá uno o pedí ampliar
          tu plan.
        </p>
      )}
      {(items ?? []).length === 0 && (
        <p className="text-sm muted">Todavía no cargaste servicios.</p>
      )}
      {/* PC: dos columnas para no tener una lista eterna. Celular igual. */}
      <ul className="space-y-2 lg:grid lg:grid-cols-2 lg:gap-2 lg:space-y-0">
        {(items ?? []).map((i) => (
          <li key={i.id}>
            <Link
              href={`/${slug}/admin/catalogo?editar=${i.id}`}
              className="flex items-center justify-between gap-3 card !rounded-xl p-3 text-sm lg:h-full"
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
          Cada servicio tiene la persona que lo da, con sus días y horarios.
          Dos personas distintas pueden atender a la misma hora.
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
            <p className="muted basis-full text-[12px]">
              Atiende: {daysText(x) || "con el horario del negocio"} ·{" "}
              <Link href={`/${slug}/admin/agenda?s=config#pro-${x.id}`} className="brand">
                Cambiar días y horarios
              </Link>
            </p>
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
              placeholder="Nombre y apellido del profesional"
              className="min-w-0 flex-1 rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-sm text-[var(--ink)]"
            />
            <button className="btn btn-primary !min-h-11 !w-auto px-5 !text-sm">
              Sumar
            </button>
          </form>
        )}
        <StaffNameTip />
      </div>
    </section>
  );
}
