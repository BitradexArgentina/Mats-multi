"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireMember, num, txt } from "@/lib/admin";
import { refreshStore } from "@/lib/business";
import { RUBROS } from "@/lib/rubros";
import { copyItems, designOf, DAY_KEYS, hideItems, pasteItems, presetDays } from "@/lib/setup";
import type { Brand, Business, DaySchedule, Item } from "@/types/db";

/**
 * Pasos del asistente de arranque del dueño. Cada uno guarda y pasa al siguiente.
 * Siempre se lee la tienda fresca de la base (no la de caché) para no pisar lo recién guardado.
 */
async function ctx(slug: string) {
  const m = await requireMember(slug);
  if (!m.owner) redirect(`/${slug}/admin?oops=NO_AUTORIZADO`);
  const { data } = await m.supabase.from("businesses").select("*").eq("id", m.biz.id).single();
  return { ...m, fresh: (data ?? m.biz) as Business };
}

const wzOf = (b: Business) => (b.brand?.wz ?? {}) as NonNullable<Brand["wz"]>;

async function next(slug: string, biz: Business, step: number, extra: Partial<Business> = {}, brand: Partial<Brand> = {}) {
  const { supabase } = await requireMember(slug);
  const wz = wzOf(biz);
  const { error } = await supabase
    .from("businesses")
    .update({ ...extra, brand: { ...biz.brand, ...brand, wz: { ...wz, ...(brand.wz ?? {}), s: Math.max(wz.s ?? 0, step) } } })
    .eq("id", biz.id);
  if (error) redirect(`/${slug}/admin/empezar?p=${step}&err=${encodeURIComponent(error.message.slice(0, 140))}`);
  refreshStore(slug, biz.id);
  revalidatePath(`/${slug}`, "layout");
  redirect(`/${slug}/admin/empezar?p=${step + 1}`);
}

/** Paso 1: rubro. Carga los servicios de la demo del rubro (con fotos, fichas y duración) y su color. */
export async function stepRubro(slug: string, form: FormData) {
  const { supabase, fresh } = await ctx(slug);
  const rubro = txt(form, "rubro", 40);
  const wz = wzOf(fresh);
  if (rubro === "otro") {
    await hideItems(supabase, fresh.id, true);
    return next(slug, fresh, 1, {}, { wz: { rubro } });
  }
  if (!RUBROS.some((r) => r.slug === rubro)) redirect(`/${slug}/admin/empezar?p=1&err=${encodeURIComponent("Elegí tu rubro.")}`);
  const { data: demo } = await supabase.from("businesses").select("id,brand").eq("slug", rubro).maybeSingle();
  if (!demo) redirect(`/${slug}/admin/empezar?p=1&err=${encodeURIComponent("No encontré esa plantilla. Probá con otra.")}`);
  // La demo no se copia a sí misma.
  if (demo.id === fresh.id) return next(slug, fresh, 1, {}, { wz: { rubro } });
  // Si ya había elegido otro rubro, esos servicios se ocultan; si no, solo los de muestra de Mats.
  if (wz.rubro && wz.rubro !== rubro) await hideItems(supabase, fresh.id);
  else if (!wz.rubro) await hideItems(supabase, fresh.id, true);
  if (wz.rubro !== rubro) {
    let bad = "";
    try {
      await copyItems(supabase, fresh, demo.id, false);
    } catch (e) {
      bad = (e as Error).message.slice(0, 140);
    }
    if (bad) redirect(`/${slug}/admin/empezar?p=1&err=${encodeURIComponent(bad)}`);
  }
  return next(slug, fresh, 1, {}, { ...designOf(demo.brand), wz: { rubro } });
}

/** Paso 2: nombre, color, logo y banner (las imágenes ya vienen subidas desde el navegador). */
export async function stepMarca(slug: string, form: FormData) {
  const { fresh } = await ctx(slug);
  const ok = (u: string) => (/^https:\/\//.test(u) ? u : undefined);
  const logo = ok(txt(form, "logo", 1000));
  const cover = ok(txt(form, "cover", 1000));
  const primary = /^#[0-9a-fA-F]{6}$/.test(txt(form, "primary", 7)) ? txt(form, "primary", 7) : undefined;
  return next(
    slug,
    fresh,
    2,
    { name: txt(form, "name", 60) || fresh.name },
    { ...(logo ? { logo } : {}), ...(cover ? { cover } : {}), ...(primary ? { primary, accent: primary, palette: primary } : {}) },
  );
}

/** Paso 3: precios en una sola pantalla (y sumar desde una lista pegada). */
export async function stepPrecios(slug: string, form: FormData) {
  const { supabase, fresh } = await ctx(slug);
  const ids = form.getAll("id").map(String);
  for (const id of ids) {
    const hide = form.get(`hide_${id}`) === "on";
    const name = txt(form, `name_${id}`, 80);
    const price = Math.max(0, Math.round(Number(String(form.get(`price_${id}`) ?? "").replace(/\D/g, "")) || 0));
    const dur = num(form, `dur_${id}`, 5, 600, 60);
    const row: Partial<Item> = hide ? { active: false } : { ...(name ? { name } : {}), price };
    if (!hide && form.has(`dur_${id}`)) row.duration_min = Math.round(dur);
    await supabase.from("items").update(row).eq("id", id).eq("business_id", fresh.id);
  }
  const list = txt(form, "list", 8000);
  if (list) {
    let res: readonly [number, number] = [0, 0];
    let bad = "";
    try {
      res = await pasteItems(supabase, fresh, list, { category: "Servicios" });
    } catch (e) {
      bad = (e as Error).message.slice(0, 140);
    }
    if (!bad && !res[1]) bad = "No encontré precios en la lista. Poné un servicio por renglón, por ejemplo: Corte de pelo 9000 45 min";
    if (!bad && !res[0]) bad = "Llegaste al máximo de servicios de tu plan.";
    if (bad) redirect(`/${slug}/admin/empezar?p=3&err=${encodeURIComponent(bad)}`);
    // Con lista nueva, se queda en el mismo paso para revisar los precios.
    refreshStore(slug, fresh.id);
    redirect(`/${slug}/admin/empezar?p=3&ok=1`);
  }
  return next(slug, fresh, 3);
}

/** Paso 4: horarios con un toque y seña. También se aplican al profesional. */
export async function stepHorarios(slug: string, form: FormData) {
  const { supabase, fresh } = await ctx(slug);
  const preset = txt(form, "preset", 20);
  const time = (v: string, fb: string) => (/^\d{2}:\d{2}$/.test(v) ? v : fb);
  let days = presetDays(preset) as Record<string, DaySchedule> | null;
  if (!days) {
    days = {};
    for (const k of DAY_KEYS) {
      const from = time(txt(form, `from${k}`, 5), "09:00");
      const to = time(txt(form, `to${k}`, 5), "18:00");
      days[k] = { on: form.get(`on${k}`) === "on" && to > from, from, to };
    }
  }
  if (!Object.values(days).some((d) => d.on)) redirect(`/${slug}/admin/empezar?p=4&err=${encodeURIComponent("Elegí al menos un día de atención.")}`);
  const dep = Math.round(num(form, "dep", 0, 100, 30));
  const { data: staff } = await supabase.from("staff").select("id,hours").eq("business_id", fresh.id).eq("active", true);
  for (const s of staff ?? []) {
    const h = (s.hours ?? {}) as { off?: string[] };
    await supabase.from("staff").update({ hours: { days, off: h.off ?? [] } }).eq("id", s.id);
  }
  return next(slug, fresh, 4, { booking: { ...fresh.booking, days, dep } });
}

/** Paso 5: cómo te pagan. Solo el dueño real (Mats no ve ni toca estos datos). */
export async function stepCobro(slug: string, form: FormData) {
  const { supabase, fresh, payOwner } = await ctx(slug);
  if (!payOwner) return next(slug, fresh, 5);
  const alias = txt(form, "alias", 40);
  const cbu = txt(form, "cbu", 22).replace(/\D/g, "");
  if (alias || cbu) {
    const p = fresh.payments ?? {};
    const { error } = await supabase
      .from("businesses")
      .update({ payments: { ...p, transfer: true, alias, cbu: cbu.length === 22 ? cbu : p.cbu, titular: txt(form, "titular", 80) || p.titular, banco: txt(form, "banco", 80) || p.banco } })
      .eq("id", fresh.id);
    if (error) redirect(`/${slug}/admin/empezar?p=5&err=${encodeURIComponent(error.message.includes("SOLO_DUENO") ? "Solo el dueño puede cargar los datos de cobro." : error.message.slice(0, 140))}`);
  }
  return next(slug, fresh, 5);
}

/** Paso 6: listo. Marca el asistente como terminado y vuelve al panel. */
export async function finish(slug: string) {
  const { supabase, fresh } = await ctx(slug);
  await supabase
    .from("businesses")
    .update({ brand: { ...fresh.brand, wz: { ...wzOf(fresh), s: 6, done: true } } })
    .eq("id", fresh.id);
  refreshStore(slug, fresh.id);
  redirect(`/${slug}/admin?bienvenida=1`);
}

/** Salir del asistente (se retoma desde el Inicio cuando quiera). */
export async function leave(slug: string) {
  const { supabase, fresh } = await ctx(slug);
  await supabase
    .from("businesses")
    .update({ brand: { ...fresh.brand, wz: { ...wzOf(fresh), s: wzOf(fresh).s ?? 0 } } })
    .eq("id", fresh.id);
  refreshStore(slug, fresh.id);
  redirect(`/${slug}/admin`);
}
