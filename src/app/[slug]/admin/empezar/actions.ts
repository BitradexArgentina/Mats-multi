"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireMember, num, txt } from "@/lib/admin";
import { refreshStore } from "@/lib/business";
import { RUBROS } from "@/lib/rubros";
import { WELCOME_MAX } from "@/lib/texts";
import { copyItems, designOf, DAY_KEYS, hideItems, pasteItems, presetDays, staffFor } from "@/lib/setup";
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

/**
 * Paso 2: datos del negocio (pedido Maty): nombre y WhatsApp obligatorios; dirección, redes y descripción opcionales.
 * Se guardan donde ya los usa la tienda (contact y brand), así quedan iguales a editarlos desde Marca.
 */
export async function stepDatos(slug: string, form: FormData) {
  const { fresh } = await ctx(slug);
  const back = (e: string) => redirect(`/${slug}/admin/empezar?p=2&err=${encodeURIComponent(e)}`);
  const name = txt(form, "name", 60);
  const wa = txt(form, "whatsapp", 20).replace(/\D/g, "");
  if (!name) back("Escribí el nombre de tu negocio.");
  if (wa.length < 8) back("Escribí tu WhatsApp con código de país y de área, sin espacios. Ej: 5491122334455");
  const maps = txt(form, "maps", 1000);
  const c = fresh.contact ?? {};
  const about = txt(form, "about", 600);
  return next(
    slug,
    fresh,
    2,
    {
      name,
      contact: {
        ...c,
        whatsapp: wa,
        address: txt(form, "address", 200),
        maps: /^https:\/\//.test(maps) ? maps : "",
        instagram: txt(form, "instagram", 60).replace(/^@/, ""),
        facebook: txt(form, "facebook", 200).replace(/^@/, ""),
        tiktok: txt(form, "tiktok", 60).replace(/^@/, ""),
        google: c.google ?? "",
      },
    },
    { welcome: txt(form, "welcome", WELCOME_MAX), studio: { ...(fresh.brand?.studio ?? {}), about } },
  );
}

/** Paso 3: nombre, color, logo y banner (las imágenes ya vienen subidas desde el navegador). */
export async function stepMarca(slug: string, form: FormData) {
  const { fresh } = await ctx(slug);
  const ok = (u: string) => (/^https:\/\//.test(u) ? u : undefined);
  const logo = ok(txt(form, "logo", 1000));
  const cover = ok(txt(form, "cover", 1000));
  const primary = /^#[0-9a-fA-F]{6}$/.test(txt(form, "primary", 7)) ? txt(form, "primary", 7) : undefined;
  return next(
    slug,
    fresh,
    3,
    { name: txt(form, "name", 60) || fresh.name },
    { ...(logo ? { logo } : {}), ...(cover ? { cover } : {}), ...(primary ? { primary, accent: primary, palette: primary } : {}) },
  );
}

/** Paso 4: tu equipo. Quiénes atienden (cada uno con su agenda). Nuevos arrancan con el horario del negocio. */
export async function stepEquipo(slug: string, form: FormData) {
  const { supabase, fresh } = await ctx(slug);
  const back = (e: string) => redirect(`/${slug}/admin/empezar?p=4&err=${encodeURIComponent(e)}`);
  const ids = form.getAll("sid").map(String);
  const names: string[] = [];
  for (const id of ids) {
    const name = txt(form, `sname_${id}`, 60);
    if (name) names.push(name.toLowerCase());
  }
  const fresh_ = [0, 1, 2, 3, 4, 5].map((i) => txt(form, `nname_${i}`, 60)).filter(Boolean);
  const all = [...names, ...fresh_.map((n) => n.toLowerCase())];
  if (new Set(all).size !== all.length) back("Hay dos personas con el mismo nombre. Usá nombre y apellido para que cada una tenga su propia agenda.");
  for (const id of ids) {
    const name = txt(form, `sname_${id}`, 60);
    if (name) await supabase.from("staff").update({ name }).eq("id", id).eq("business_id", fresh.id);
  }
  let bad = "";
  for (const name of fresh_) {
    const { error } = await supabase.from("staff").insert({ business_id: fresh.id, name, active: true, hours: { days: fresh.booking?.days ?? {}, off: [] } });
    if (error) {
      bad = error.message.includes("LIMITE_PROFESIONALES") ? "Tu plan no permite más profesionales. Pedí sumar más a Mats desde Mi cuenta." : "No pudimos guardar a una persona. Probá de nuevo.";
      break;
    }
  }
  if (bad) back(bad);
  return next(slug, fresh, 4);
}

/** Paso 5: precios en una sola pantalla (servicio o producto, precio anterior, quién lo hace) y sumar nuevos. */
export async function stepPrecios(slug: string, form: FormData) {
  const { supabase, fresh } = await ctx(slug);
  const back = (e: string) => redirect(`/${slug}/admin/empezar?p=5&err=${encodeURIComponent(e)}`);
  const { data: team } = await supabase.from("staff").select("id").eq("business_id", fresh.id).eq("active", true).order("sort").order("created_at");
  const valid = new Set((team ?? []).map((x) => x.id as string));
  const money = (k: string) => Math.max(0, Math.round(Number(String(form.get(k) ?? "").replace(/\D/g, "")) || 0));
  /** Quién lo hace: el primero marcado es el principal; el resto, extra. Sin marcar = el que ya tenía (o el primero del equipo). */
  const whoOf = async (p: string, cur?: string | null) => {
    const picked = [...new Set(form.getAll(`who_${p}`).map(String))].filter((x) => valid.has(x));
    if (picked.length) return { staff_id: picked[0], staff_more: picked.slice(1) };
    if (cur && valid.has(cur)) return { staff_id: cur };
    return { staff_id: (team?.[0]?.id as string | undefined) ?? (await staffFor(supabase, fresh)) };
  };
  const own = (u: string) => /^https:\/\//.test(u) && u.includes(`/media/${fresh.id}/`);
  /** Fotos nuevas del renglón (hasta 2): ocupan su lugar y reemplazan las de muestra de la plantilla; las propias se conservan. */
  const mediaOf = (p: string, cur: Item["media"] = []) => {
    const n = [txt(form, `photo_${p}`, 1000), txt(form, `photo2_${p}`, 1000)].map((u) => (own(u) ? u : ""));
    if (!n[0] && !n[1]) return {};
    const imgs = cur.filter((m) => m.type === "image");
    const at = (i: number) => (imgs[i] && own(imgs[i].url) ? imgs[i].url : "");
    const urls = [n[0] || at(0), n[1] || at(1), ...imgs.slice(2).map((m) => m.url).filter(own)].filter((u, i, all) => u && all.indexOf(u) === i);
    return { media: [...urls.map((url) => ({ url, type: "image" as const })), ...cur.filter((m) => m.type === "video")].slice(0, 8) };
  };
  const rowOf = async (p: string, cur?: string | null): Promise<Partial<Item>> => {
    const kind: Item["kind"] = form.get(`kind_${p}`) === "product" ? "product" : "service";
    const price = money(`price_${p}`);
    const old = money(`old_${p}`);
    const name = txt(form, `name_${p}`, 80);
    return {
      kind,
      ...(name ? { name } : {}),
      price,
      // El precio anterior solo se muestra si es mayor que el actual.
      old_price: old > price ? old : 0,
      duration_min: kind === "service" ? Math.round(num(form, `dur_${p}`, 5, 600, 60)) : null,
      ...(kind === "service" ? await whoOf(p, cur) : { staff_id: null, staff_more: [] }),
    };
  };
  const ids = form.getAll("id").map(String);
  const { data: curRows } = ids.length ? await supabase.from("items").select("id,staff_id,media").eq("business_id", fresh.id).in("id", ids) : { data: [] };
  const curStaff = new Map((curRows ?? []).map((r) => [r.id as string, r.staff_id as string | null]));
  const curMedia = new Map((curRows ?? []).map((r) => [r.id as string, (r.media ?? []) as Item["media"]]));
  // Primero se eliminan y se ocultan (liberan lugar) y después se guardan los cambios.
  // Eliminar no rompe nada: los turnos viejos guardan el nombre del servicio.
  const gone = new Set(ids.filter((id) => form.get(`del_${id}`) === "on"));
  if (gone.size) {
    const { error } = await supabase.from("items").delete().eq("business_id", fresh.id).in("id", [...gone]);
    if (error) back("No pudimos eliminar un servicio. Probá de nuevo.");
  }
  for (const id of ids) if (!gone.has(id) && form.get(`hide_${id}`) === "on") await supabase.from("items").update({ active: false }).eq("id", id).eq("business_id", fresh.id);
  for (const id of ids) {
    if (gone.has(id) || form.get(`hide_${id}`) === "on") continue;
    const { error } = await supabase.from("items").update({ ...(await rowOf(id, curStaff.get(id))), ...mediaOf(id, curMedia.get(id)) }).eq("id", id).eq("business_id", fresh.id);
    if (error) back("No pudimos guardar un servicio. Revisá los datos y probá de nuevo.");
  }
  // Nuevos renglones.
  const n = Math.min(20, Math.max(0, Number(form.get("new_n")) || 0));
  for (let i = 0; i < n; i++) {
    const p = `n${i}`;
    const name = txt(form, `name_${p}`, 80);
    if (!name) continue;
    const row = await rowOf(p);
    const { error } = await supabase.from("items").insert({
      ...row,
      price: row.price ?? 0,
      business_id: fresh.id,
      name,
      category: row.kind === "product" ? "Productos" : "Servicios",
      short: "",
      descr: "",
      media: mediaOf(p).media ?? [],
      active: true,
      sort: 100 + i,
    });
    if (error) back(error.message.includes("LIMITE_SERVICIOS") ? "Llegaste al máximo de servicios y productos de tu plan. Ocultá alguno o pedí más a Mats." : "No pudimos sumar un servicio nuevo. Probá de nuevo.");
  }
  const list = txt(form, "list", 8000);
  if (list) {
    let res: readonly [number, number] = [0, 0];
    let bad = "";
    try {
      res = await pasteItems(supabase, fresh, list, { category: "Servicios", kind: form.get("list_kind") === "product" ? "product" : "service" });
    } catch (e) {
      bad = (e as Error).message.includes("LIMITE_SERVICIOS") ? "Llegaste al máximo de servicios de tu plan." : (e as Error).message.slice(0, 140);
    }
    if (!bad && !res[1]) bad = "No encontré precios en la lista. Poné un servicio por renglón, por ejemplo: Corte de pelo 9000 45 min";
    if (!bad && !res[0]) bad = "Llegaste al máximo de servicios de tu plan.";
    if (bad) back(bad);
    // Con lista nueva, se queda en el mismo paso para revisar los precios.
    refreshStore(slug, fresh.id);
    redirect(`/${slug}/admin/empezar?p=5&ok=1`);
  }
  refreshStore(slug, fresh.id);
  revalidatePath(`/${slug}`, "layout");
  if (form.get("stay") === "1") redirect(`/${slug}/admin/empezar?p=5&ok=2`);
  return next(slug, fresh, 5);
}

/** Paso 6: horarios con un toque y seña. También se aplican al profesional. */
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
  if (!Object.values(days).some((d) => d.on)) redirect(`/${slug}/admin/empezar?p=6&err=${encodeURIComponent("Elegí al menos un día de atención.")}`);
  const dep = Math.round(num(form, "dep", 0, 100, 30));
  // Solo a quienes usan el horario del negocio: los que tienen horario propio lo conservan.
  const { data: staff } = await supabase.from("staff").select("id,hours").eq("business_id", fresh.id).eq("active", true);
  const only = (staff ?? []).length === 1;
  for (const s of staff ?? []) {
    if (!only && form.get(`use_${s.id}`) !== "on") continue;
    const h = (s.hours ?? {}) as { off?: string[] };
    await supabase.from("staff").update({ hours: { days, off: h.off ?? [] } }).eq("id", s.id);
  }
  return next(slug, fresh, 6, { booking: { ...fresh.booking, days, dep } });
}

/** Paso 7: cómo te pagan. Solo el dueño real (Mats no ve ni toca estos datos). */
export async function stepCobro(slug: string, form: FormData) {
  const { supabase, fresh, payOwner } = await ctx(slug);
  if (!payOwner) return next(slug, fresh, 7);
  const alias = txt(form, "alias", 40);
  const cbu = txt(form, "cbu", 22).replace(/\D/g, "");
  if (alias || cbu) {
    const p = fresh.payments ?? {};
    const { error } = await supabase
      .from("businesses")
      .update({ payments: { ...p, transfer: true, alias, cbu: cbu.length === 22 ? cbu : p.cbu, titular: txt(form, "titular", 80) || p.titular, banco: txt(form, "banco", 80) || p.banco } })
      .eq("id", fresh.id);
    if (error) redirect(`/${slug}/admin/empezar?p=7&err=${encodeURIComponent(error.message.includes("SOLO_DUENO") ? "Solo el dueño puede cargar los datos de cobro." : error.message.slice(0, 140))}`);
  }
  return next(slug, fresh, 7);
}

/** Paso 8: listo. Marca el asistente como terminado y vuelve al panel. */
export async function finish(slug: string) {
  const { supabase, fresh } = await ctx(slug);
  await supabase
    .from("businesses")
    .update({ brand: { ...fresh.brand, wz: { ...wzOf(fresh), s: 8, done: true } } })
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
