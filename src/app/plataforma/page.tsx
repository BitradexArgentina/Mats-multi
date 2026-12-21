import { formatPrice } from "@/lib/format";
import { revalidateTag } from "next/cache";
import { LogoutButton } from "@/components/logout-button";
import { forget } from "@/lib/memo";
import { refreshStore } from "@/lib/business";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Field, Save } from "@/components/form";
import { tempPassword } from "@/lib/temp-password";
import { FirstSteps } from "@/components/first-steps";
import { BottomNav } from "@/components/bottom-nav";
import { MatsBrand } from "@/components/mats-brand";
import { txt } from "@/lib/admin";
import { FEATURE_GROUPS, FEATURES, PAID, PLANS, planKey, planLabel, planList, daysLeft, hasFeature, isLive, type PlanMap, type PlanMeta } from "@/lib/features";
import { createClient } from "@/lib/supabase/server";
import { purgeSalesPages } from "@/lib/purge-pages";
import type { Business } from "@/types/db";
import { Solicitudes, Transferencias, VentasConfig } from "./ventas";
import { Seguimiento } from "./seguimiento";
import { DeletedNote } from "./deleted-note";
import { MailUsage } from "./mail-usage";
import { PushButton } from "@/components/push-button";
import { SetupConfig } from "./setup-config";
import { GratisFields, IdleCard, SinUso, gratisForm } from "./gratis";
import { RUBROS } from "@/lib/rubros";

export const metadata = { title: "Panel maestro" };

const ERR: Record<string, string> = {
  DIAS_EN_ORDEN: "Los días sin uso tienen que ir de menor a mayor: primer aviso, segundo aviso, pausa y lista para eliminar. El resto de los planes sí se guardó.",
  NO_AUTORIZADO: "Tu cuenta no es administradora de Mats.",
  EMAIL_INVALIDO: "El email del dueño no es válido.",
  CLAVE_CORTA: "La contraseña inicial tiene que tener al menos 8 caracteres.",
  SLUG: "El identificador ya existe o no es válido. Usá minúsculas, números y guiones (ej: estetica-sofia).",
};

async function requirePlatform() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims) redirect("/login?next=/plataforma");
  const { data: ok } = await supabase.rpc("is_platform_admin");
  return { supabase, ok: Boolean(ok) };
}

/** Lee un entero del form (vacío = null). */
function intOrNull(form: FormData, key: string, max = 999) {
  const raw = String(form.get(key) ?? "").trim();
  if (!raw) return null;
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : null;
}

/** Días de vigencia → fecha de vencimiento (fin del día, hora Argentina aprox). */
function untilFromDays(days: number | null) {
  if (days == null || days <= 0) return null;
  return new Date(Date.now() + days * 864e5).toISOString();
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "America/Argentina/Buenos_Aires",
  });

/** Select único de plan: «free» = prueba, «gratis» = sin vencimiento; cualquier otro = pagando ese plan. */
function planChoice(form: FormData) {
  const v = String(form.get("plan") ?? "free");
  return v === "free" || v === "gratis" ? { plan: v as "free" | "gratis", tier: null } : { plan: "pro" as const, tier: (PAID as readonly string[]).includes(v) ? v : "pro" };
}


async function create(form: FormData) {
  "use server";
  const { supabase, ok } = await requirePlatform();
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  const slug = txt(form, "slug", 40)
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const { data: newId, error } = await supabase.rpc(
    "platform_create_business",
    {
      p_slug: slug,
      p_name: txt(form, "name", 80),
      p_email: txt(form, "email", 200),
      p_password: String(form.get("password") ?? ""),
      p_plan: planChoice(form).plan,
    },
  );
  if (error) {
    const code =
      Object.keys(ERR).find((k) => error.message.includes(k)) ??
      (/slug|duplicate|check/i.test(error.message) ? "SLUG" : "");
    redirect(
      `/plataforma?error=${code || encodeURIComponent(error.message.slice(0, 120))}`,
    );
  }
  const days = intOrNull(form, "days", 3650);
  await supabase
    .from("businesses")
    .update({
      active_until: untilFromDays(days),
      max_items: intOrNull(form, "max_items"),
      max_staff: Math.max(1, intOrNull(form, "max_staff", 50) ?? 1),
      max_courses: intOrNull(form, "max_courses") ?? 3,
      ...(planChoice(form).tier ? { tier: planChoice(form).tier } : {}),
    })
    .eq("slug", slug);
  // Plantilla por rubro: copia color y servicios/productos de la demo elegida (fotos incluidas).
  // Son filas nuevas de esta tienda: editarlas nunca toca la demo.
  const rubro = String(form.get("rubro") ?? "");
  if (newId && RUBROS.some((r) => r.slug === rubro)) {
    const { data: demo } = await supabase.from("businesses").select("id,brand").eq("slug", rubro).maybeSingle();
    if (demo) {
      const { data: lim } = await supabase.rpc("biz_max_items", { p_biz: newId });
      const { data: its } = await supabase
        .from("items")
        .select("kind,name,category,short,descr,media,price,old_price,duration_min,deposit_pct,stock,retouch_days,sort")
        .eq("business_id", demo.id)
        .eq("active", true)
        .order("kind", { ascending: false })
        .order("sort");
      const pick = (its ?? []).slice(0, lim ?? 999).map((x) => ({ ...x, business_id: newId, active: true }));
      if (pick.length) await supabase.from("items").insert(pick);
      const db = (demo.brand ?? {}) as { primary?: string; theme?: "dark" | "light" };
      const { data: cur } = await supabase.from("businesses").select("brand").eq("id", newId).maybeSingle();
      await supabase
        .from("businesses")
        .update({ brand: { ...((cur?.brand as object) ?? {}), ...(db.primary ? { primary: db.primary } : {}), ...(db.theme ? { theme: db.theme } : {}) } })
        .eq("id", newId);
    }
  }
  // Logo blanco y banner de Mats + 4 servicios de ejemplo (respeta el máximo de servicios).
  // Si se usó una plantilla, ya hay servicios y solo completa logo y banner.
  if (newId)
    await supabase.rpc("platform_seed_business", { p_business: newId });
  revalidatePath("/plataforma");
  refreshStore();
  redirect(`/plataforma?ok=${slug}`);
}

/**
 * Subir o bajar a una tienda de plan con un toque (Mats). Cambia el plan al instante y no toca el vencimiento.
 */
async function shiftTier(id: string, to: string) {
  "use server";
  const { supabase, ok } = await requirePlatform();
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  const { data: metaRaw } = await supabase.rpc("plan_meta");
  if (!(metaRaw && to in (metaRaw as object))) redirect("/plataforma?s=tiendas&error=PLAN");
  const { error } = await supabase.from("businesses").update({ tier: to, chg: null, next_cfg: null }).eq("id", id);
  revalidatePath("/plataforma");
  refreshStore();
  redirect(`/plataforma?s=tiendas&saved=${id}${error ? `&error=${encodeURIComponent(error.message.slice(0, 120))}` : ""}#t-${id}`);
}

async function update(id: string, form: FormData) {
  "use server";
  const { supabase, ok } = await requirePlatform();
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  const { plan, tier } = planChoice(form);
  // Atajo: según el plan, prender todo, apagar todo, o lo que se tildó a mano.
  const preset = String(form.get("preset") ?? "");
  const features =
    preset === "plan"
      ? {} // vacío = sigue lo que arme Mats en «Planes», también cuando lo cambie después
      : Object.fromEntries(
          FEATURES.map((f) => [f.key, preset === "all" ? true : preset === "none" ? false : form.get(`f_${f.key}`) === "on"]),
        );
  const patch: Partial<Business> = {
    plan,
    ...(tier ? { tier } : {}),
    status: form.get("status") === "suspended" ? "suspended" : "active",
    features,
    max_items: intOrNull(form, "max_items"),
    extra_items: Math.max(0, intOrNull(form, "extra_items", 1000) ?? 0),
    max_staff: Math.max(1, intOrNull(form, "max_staff", 50) ?? 1),
    max_courses: intOrNull(form, "max_courses"),
    max_photos: Math.min(8, Math.max(1, intOrNull(form, "max_photos", 8) ?? 2)),
  };
  // Vigencia: "Sin vencimiento" borra la fecha; N días renueva desde hoy (y reactiva).
  const vig = String(form.get("vigencia") ?? "keep");
  if (vig === "none") patch.active_until = null;
  else if (vig !== "keep") {
    const d = intOrNull(form, "vigencia", 3650);
    if (d) {
      patch.active_until = untilFromDays(d);
      patch.status = "active";
    }
  } else if (plan !== "gratis") {
    // Sale de Gratis (que no vence) sin elegir vigencia: arranca hoy, para que no quede sin vencimiento.
    const { data: was } = await supabase.from("businesses").select("plan").eq("id", id).maybeSingle();
    if (was?.plan === "gratis") patch.active_until = untilFromDays(plan === "free" ? 15 : 30);
  }
  const { error } = await supabase
    .from("businesses")
    .update(patch)
    .eq("id", id);
  if (error)
    redirect(
      `/plataforma?error=${encodeURIComponent(error.message.slice(0, 120))}`,
    );
  revalidatePath("/plataforma");
  refreshStore();
  revalidatePath("/", "layout");
  redirect(`/plataforma?saved=${id}#t-${id}`);
}

async function setPassword(id: string, form: FormData) {
  "use server";
  const { supabase, ok } = await requirePlatform();
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  const { error } = await supabase.rpc("platform_set_owner_password", {
    p_business: id,
    p_password: String(form.get("password") ?? ""),
  });
  if (error)
    redirect(
      `/plataforma?t=${id}&error=${error.message.includes("CLAVE_CORTA") ? "CLAVE_CORTA" : encodeURIComponent(error.message.slice(0, 120))}#t-${id}`,
    );
  redirect(`/plataforma?pw=1&t=${id}#t-${id}`);
}

/** Borra la tienda con todo lo suyo (turnos, academia, fotos, usuarios del dueño). Pide escribir el link para confirmar. */
async function removeBusiness(id: string, slug: string, form: FormData) {
  "use server";
  const { supabase, ok } = await requirePlatform();
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  if (String(form.get("confirm") ?? "").trim().toLowerCase() !== slug) redirect(`/plataforma?t=${id}&error=${encodeURIComponent("Para eliminar, escribí el link exacto de la tienda.")}#t-${id}`);
  // Fotos de la tienda (carpeta <id>/ del depósito «media»).
  const bucket = supabase.storage.from("media");
  const files: string[] = [];
  const walk = async (dir: string, depth: number) => {
    const { data } = await bucket.list(dir, { limit: 1000 });
    for (const f of data ?? []) {
      const path = `${dir}/${f.name}`;
      if (f.id) files.push(path);
      else if (depth < 3) await walk(path, depth + 1);
    }
  };
  await walk(id, 0).catch(() => {});
  for (let i = 0; i < files.length; i += 100) await bucket.remove(files.slice(i, i + 100));
  const { error } = await supabase.rpc("platform_delete_business", { p_id: id });
  if (error) redirect(`/plataforma?error=${encodeURIComponent(error.message.slice(0, 120))}`);
  refreshStore(slug, id);
  revalidatePath("/", "layout");
  redirect(`/plataforma?deleted=${encodeURIComponent(slug)}`);
}

async function savePlans(form: FormData) {
  "use server";
  const { supabase, ok } = await requirePlatform();
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  const plans = Object.fromEntries(PLANS.map((p) => [p.key, FEATURES.filter((f) => form.get(`${p.key}_${f.key}`) === "on").map((f) => f.key)]));
  const { error } = await supabase.rpc("platform_set_plans", { p: plans });
  // Nombre, precio y texto de cada plan pago.
  const meta = Object.fromEntries(
    PAID.map((k, i) => [k, {
      label: txt(form, `label_${k}`, 30) || planLabel(k),
      price: Math.max(0, Math.round(Number(String(form.get(`price_${k}`) ?? "").replace(/\D/g, "")) || 0)),
      hint: txt(form, `hint_${k}`, 110),
      order: i + 1,
      pros: Math.min(50, Math.max(1, Math.round(Number(form.get(`pros_${k}`)) || 1))),
      pro_price: Math.max(0, Math.round(Number(String(form.get(`pro_price_${k}`) ?? "").replace(/\D/g, "")) || 0)),
      // Interruptor: si está apagado, el plan no deja sumar profesionales extra (ni en ventas ni en el panel).
      extra_off: form.get(`extra_on_${k}`) !== "on",
      // «Configuración incluida»: el dueño puede pedir que Mats le arme la tienda.
      setup_inc: form.get(`setup_inc_${k}`) === "on",
      // Turnos por mes (0 = sin límite): cuida la base gratis en los planes baratos.
      max_turnos: Math.max(0, Math.min(100000, Math.round(Number(String(form.get(`max_turnos_${k}`) ?? "").replace(/\D/g, "")) || 0))),
      // Servicios y productos que puede cargar cada tienda del plan (0 = sin límite).
      max_items: Math.max(0, Math.min(5000, Math.round(Number(String(form.get(`max_items_${k}`) ?? "").replace(/\D/g, "")) || 0))),
      // Academia: cursos incluidos en el plan y precio de cada curso adicional por mes.
      courses: Math.max(0, Math.min(200, Math.round(Number(String(form.get(`courses_${k}`) ?? "").replace(/\D/g, "")) || 0))),
      course_price: Math.max(0, Math.round(Number(String(form.get(`course_price_${k}`) ?? "").replace(/\D/g, "")) || 0)),
      // «Qué incluye»: 6 casilleros (uno por renglón). Se aceptan también renglones pegados juntos.
      bullets: Array.from({ length: 6 }, (_, i) => String(form.get(`bullets_${k}_${i}`) ?? ""))
        .concat(String(form.get(`bullets_${k}`) ?? "").split("\n"))
        .map((l) => l.trim().slice(0, 70))
        .filter(Boolean)
        .slice(0, 6),
    }]),
  );
  if (!error) await supabase.rpc("platform_set_plan_meta", { p: meta });
  const { error: gError } = error ? { error: null } : await supabase.rpc("platform_set_gratis", { p: gratisForm(form) });
  if (error) redirect(`/plataforma?s=planes&error=${encodeURIComponent(error.message.slice(0, 120))}`);
  // Opcional: las tiendas de ese plan vuelven a seguir el plan (se borran sus ajustes a mano).
  for (const p of PLANS) {
    if (form.get(`apply_${p.key}`) !== "on") continue;
    if (p.key === "free" || p.key === "gratis") await supabase.from("businesses").update({ features: {} }).eq("plan", p.key);
    else await supabase.from("businesses").update({ features: {} }).eq("plan", "pro").eq("tier", p.key);
  }
  refreshStore();
  revalidatePath("/", "layout");
  await purgeSalesPages();
  if (gError) redirect(`/plataforma?s=planes&error=${gError.message.includes("DIAS_EN_ORDEN") ? "DIAS_EN_ORDEN" : encodeURIComponent(gError.message.slice(0, 120))}`);
  redirect("/plataforma?s=planes&ok_planes=1");
}

async function saveSupport(form: FormData) {
  "use server";
  const { supabase, ok } = await requirePlatform();
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  const wa = String(form.get("support_wa") ?? "").replace(/\D/g, "").slice(0, 20);
  await supabase.from("platform_cfg").update({ support_wa: wa, updated_at: new Date().toISOString() }).eq("id", 1);
  revalidateTag("mats-contact", { expire: 0 });
  forget("mats-contact");
  await purgeSalesPages();
  redirect("/plataforma");
}

/** Promo emergente de la página de ventas: se prende, se apaga y se edita desde Configuración. */
async function saveSalesPromo(form: FormData) {
  "use server";
  const { supabase, ok } = await requirePlatform();
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  const to = String(form.get("p_to") ?? "#planes");
  const link = String(form.get("p_link") ?? "").trim();
  const img = String(form.get("p_img") ?? "");
  const promo = {
    on: form.get("p_on") === "on",
    title: txt(form, "p_title", 50),
    text: txt(form, "p_text", 180),
    cta: txt(form, "p_cta", 28) || "Quiero aprovecharlo",
    to: ["#planes", "/empezar", "#demos", "#academia", "wa"].includes(to) ? to : "#planes",
    link: /^https:\/\/[^\s"'<>]{4,300}$/.test(link) ? link : "",
    img: SALES_IMGS.some(([v]) => v === img) ? img : "",
    v: String(Date.now()),
  };
  await supabase.from("platform_cfg").update({ sales_promo: promo, updated_at: new Date().toISOString() }).eq("id", 1);
  revalidateTag("sales-promo", { expire: 0 });
  forget("sales-promo");
  await purgeSalesPages();
  redirect("/plataforma?s=config&ok_promo=1#promo-ventas");
}

const SALES_IMGS: [string, string][] = [
  ["", "Sin imagen"],
  ["/brand/mats-banner.webp", "Banner de Mats"],
  ["/landing/demo/aura-estetica.jpg", "Tienda demo (Aura Estética)"],
  ["/landing/demo/academia.jpg", "Academia demo (Lingua)"],
  ["/landing/tarjeta-turno.jpg", "Tarjeta de turno"],
];

export default function Page({ searchParams }: PageProps<"/plataforma">) {
  return (
    <main className="store mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 pb-28 pt-6 lg:max-w-5xl">
      <div className="flex items-center justify-between">
        <MatsBrand link className="w-28" />
        <div className="flex items-center gap-2">
          <span className="eyebrow hidden sm:inline">Panel maestro</span>
          <LogoutButton next="/plataforma" className="chip !h-9 !px-3 text-sm" />
        </div>
      </div>
      <Suspense fallback={<p className="muted text-sm">Cargando…</p>}>
        <Master searchParams={searchParams} />
      </Suspense>
      <BottomNav
        items={[
          { href: "/plataforma", label: "Tiendas", icon: "store", exact: true },
          { href: "/plataforma?s=solicitudes", label: "Solicitudes", icon: "people", exact: true },
          { href: "/plataforma?s=seguimiento", label: "Seguimiento", icon: "cash", exact: true },
          { href: "/plataforma?s=nueva", label: "Nueva", icon: "plus", exact: true },
          { href: "/plataforma?s=planes", label: "Planes", icon: "gift", exact: true },
          { href: "/plataforma?s=config", label: "Configuración", icon: "gear", exact: true },
          { href: "/demo", label: "Ver demo", icon: "eye" },
          { href: "/demo/admin", label: "Mi panel", icon: "home" },
        ]}
      />
    </main>
  );
}

async function Master({
  searchParams,
}: Pick<PageProps<"/plataforma">, "searchParams">) {
  const sp = await searchParams;
  const { supabase, ok } = await requirePlatform();
  if (!ok)
    return (
      <div className="space-y-3">
        <p className="muted text-sm">{ERR.NO_AUTORIZADO}</p>
        <LogoutButton next="/plataforma" label="Cerrar sesión y entrar con otra cuenta" className="btn btn-primary" />
      </div>
    );
  // Todo en paralelo (antes eran 6 consultas una detrás de otra).
  const [{ data }, { data: plansRaw }, { data: metaRaw }, { data: owners }, { data: cfg }, { count: armados }, { data: gratis }] = await Promise.all([
    supabase.from("businesses").select("*").order("created_at", { ascending: false }),
    supabase.rpc("plan_defaults"),
    supabase.rpc("plan_meta"),
    supabase.rpc("platform_owners"),
    supabase.from("platform_cfg").select("support_wa,sales_promo").eq("id", 1).maybeSingle(),
    // Pedidos de armado sin entregar (bandeja «Armados»).
    supabase.from("setup_requests").select("id", { count: "exact", head: true }).neq("status", "entregado"),
    supabase.rpc("gratis_offer"),
  ]);
  const plans = (plansRaw ?? {}) as PlanMap;
  const meta = { ...((metaRaw ?? {}) as PlanMeta), gratis: { label: gratis?.label } } as PlanMeta;
  const list = ((data ?? []) as Business[]).map((b) => ({ ...b, plans }));
  const ownerOf = (id: string) =>
    (owners ?? [])
      .filter((o) => o.business_id === id)
      .map((o) => o.email)
      .join(", ");
  const promo = (cfg?.sales_promo ?? {}) as { on?: boolean; title?: string; text?: string; cta?: string; to?: string; link?: string; img?: string };
  const error = typeof sp.error === "string" ? (ERR[sp.error] ?? sp.error) : "";
  const created = typeof sp.ok === "string" ? sp.ok : "";
  const pwChanged = sp.pw === "1";
  const sec = sp.s === "seguimiento" ? "seguimiento" : sp.s === "planes" ? "planes" : sp.s === "nueva" ? "nueva" : sp.s === "config" ? "config" : sp.s === "solicitudes" ? "solicitudes" : "tiendas";
  const field =
    "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";

  return (
    <>
      {error && (
        <p className="card border-red-400/40 p-3 text-sm text-red-300">
          {error}
        </p>
      )}
      {typeof sp.deleted === "string" && <DeletedNote slug={sp.deleted} />}
      {pwChanged && (
        <p className="card p-3 text-sm">
          Listo, la contraseña del dueño quedó cambiada.
        </p>
      )}
      {created && (
        <p className="card p-3 text-sm">
          Tienda creada:{" "}
          <Link className="brand underline" href={`/${created}`}>
            /{created}
          </Link>
          . El dueño entra en{" "}
          <Link
            className="brand underline"
            href={`/login?next=/${created}/admin`}
          >
            /login
          </Link>{" "}
          con el email y la contraseña que cargaste.
        </p>
      )}

      {sec === "tiendas" && (
        <Link href="/plataforma/armados" className={`card flex items-center gap-3 p-3 ${armados ? "border-[var(--pk)]" : ""}`}>
          <span className="text-2xl">📥</span>
          <span className="min-w-0 flex-1 text-sm">
            <b className="block">Armados</b>
            <span className="muted">{armados ? `${armados} ${armados === 1 ? "pedido de armado sin entregar" : "pedidos de armado sin entregar"}` : "Pedidos de armado de los clientes con configuración incluida"}</span>
          </span>
          {armados ? <b className="grid h-7 min-w-7 place-items-center rounded-full bg-[var(--pk)] px-2 text-[13px] text-black">{armados}</b> : <span className="text-[var(--pk)]">→</span>}
        </Link>
      )}
      {sec === "tiendas" && (
        <div className="flex flex-wrap gap-2">
          <FirstSteps
            title="Primeros pasos"
            steps={[
              { icon: "🛟", title: "Tu soporte", text: "Cargá tu WhatsApp en Configuración: aparece en el pie de todas las tiendas y en «Soporte Mats».", href: "/plataforma?s=config" },
              { icon: "➕", title: "Creá una tienda", text: "En «Nueva» cargás nombre, link, email y contraseña del dueño, plan y días de prueba.", href: "/plataforma?s=nueva" },
              { icon: "🎛️", title: "Prendé módulos", text: "En cada tienda elegí «según el plan», «prender todo» o tildá uno por uno." },
              { icon: "⏳", title: "Vencimientos", text: "Al vencer la prueba, la tienda pasa al plan Gratis (si está prendido y hay lugar). Un plan pago vencido se pausa solo. Nunca se borra nada: sumá días para reactivarla." },
              { icon: "🔑", title: "Entrá a cualquier panel", text: "Desde la tienda tocá «Panel»: tenés todos los permisos." },
            ]}
          />
        </div>
      )}

      {sec === "solicitudes" && (
        <details className="card group overflow-hidden text-sm [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
            <span className="text-xl">🔔</span>
            <b className="min-w-0 flex-1 text-[16px]">Alertas con sonido</b>
            <span className="muted text-lg transition group-open:rotate-180">⌄</span>
          </summary>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hair)] p-3">
            <small className="muted min-w-0 flex-1">Te avisa al instante cuando entra una transferencia para aprobar. Activalo en cada celular o compu.</small>
            <PushButton />
          </div>
        </details>
      )}
      {sec === "solicitudes" && <Transferencias supabase={supabase} />}
      {sec === "solicitudes" && <Solicitudes supabase={supabase} />}

      {sec === "tiendas" && list.some((b) => b.plan === "gratis") && <IdleCard supabase={supabase} />}
      {sec === "seguimiento" && <SinUso supabase={supabase} cfg={gratis ?? null} />}
      {sec === "seguimiento" && <Seguimiento supabase={supabase} />}

      {sec === "planes" && (
        <section className="space-y-3">
          <h1 className="title-grad text-3xl">Planes</h1>
          <p className="muted text-sm">
            Cada tienda en prueba usa lo del plan <b>Prueba</b>. Cuando termina, pasa a <b>Gratis</b>; cuando paga, al plan que eligió. Acá cambiás el nombre, el precio por mes, el texto y qué trae cada plan. Si a una tienda le cambiaste algo a mano en «Tiendas», eso se respeta, salvo que marques «Aplicar a todas».
          </p>
          {sp.ok_planes === "1" && <p className="card p-3 text-sm">✅ Planes guardados.</p>}
          <form action={savePlans} className="space-y-3">
            <p className="muted text-[13px]">Tocá un plan para abrirlo y editarlo.</p>
            {PLANS.map((p) => {
              const on = planList(p.key, plans);
              return (
                <details key={p.key} className="card group p-0 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
                    <span className="min-w-0 flex-1">
                      <b className="block text-lg font-semibold">{p.key === "free" ? "🎁 Prueba gratis" : p.key === "gratis" ? `🌱 ${planLabel(p.key, meta)} (sin vencimiento)` : `👑 ${planLabel(p.key, meta)}`}</b>
                      <small className="muted">
                        {p.key === "free" ? "Lo que usan las tiendas en prueba" : p.key === "gratis" ? (gratis ? (gratis.on ? (gratis.open ? "Prendido" : "Sin lugar") : "Apagado para tiendas nuevas") : "Falta activar") : meta[p.key]?.price ? `${formatPrice(Number(meta[p.key]?.price), "ARS")} por mes` : "Sin precio"} · {on.length} funciones ·{" "}
                        {list.filter((b) => planKey(b) === p.key).length} tiendas
                      </small>
                    </span>
                    <span className="text-[22px] font-light leading-none text-[var(--pk)] transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <div className="space-y-3 border-t border-[var(--hair)] p-4">
                  {p.key === "free" ? (
                    <p className="muted text-sm">Los días de prueba se cambian en Configuración → «Para cerrar ventas».</p>
                  ) : p.key === "gratis" ? (
                    <GratisFields cfg={gratis ?? null} used={list.filter((b) => b.plan === "gratis" && b.status === "active").length} field={field} />
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
                      <label className="space-y-1 text-sm">
                        <span className="muted">Nombre del plan</span>
                        <input name={`label_${p.key}`} maxLength={30} defaultValue={planLabel(p.key, meta)} className={field} />
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="muted">Precio por mes ($)</span>
                        <input name={`price_${p.key}`} inputMode="numeric" defaultValue={meta[p.key]?.price ?? ""} className={field} />
                      </label>
                      <label className="space-y-1 text-sm sm:col-span-2">
                        <span className="muted">Texto corto (lo ven en la página de ventas y en los mails)</span>
                        <input name={`hint_${p.key}`} maxLength={110} defaultValue={meta[p.key]?.hint ?? ""} className={field} />
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="muted">Profesionales incluidos</span>
                        <input name={`pros_${p.key}`} type="number" min={1} max={50} defaultValue={meta[p.key]?.pros ?? 1} className={field} />
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="muted">Profesional extra ($ por mes)</span>
                        <input name={`pro_price_${p.key}`} inputMode="numeric" defaultValue={meta[p.key]?.pro_price ?? ""} className={field} />
                      </label>
                      <label className="flex items-start gap-2.5 rounded-xl border border-[var(--hair)] bg-[var(--s1)] p-2.5 text-sm sm:col-span-2">
                        <input type="checkbox" name={`extra_on_${p.key}`} defaultChecked={!meta[p.key]?.extra_off} className="mt-0.5 h-5 w-5 accent-[var(--pk)]" />
                        <span>
                          <b className="block font-semibold">Permitir sumar profesionales extra</b>
                          <small className="muted">Apagado: este plan queda con los profesionales incluidos. No aparece el «+» en la página de ventas, al contratar ni en el panel del dueño.</small>
                        </span>
                      </label>
                      <label className="flex items-start gap-2.5 rounded-xl border border-[var(--hair)] bg-[var(--s1)] p-2.5 text-sm sm:col-span-2">
                        <input type="checkbox" name={`setup_inc_${p.key}`} defaultChecked={!!meta[p.key]?.setup_inc} className="mt-0.5 h-5 w-5 accent-[var(--pk)]" />
                        <span>
                          <b className="block font-semibold">Configuración incluida</b>
                          <small className="muted">Prendido: el dueño ve «Que me armen la tienda», manda su lista, fotos y logo, y te llega a la bandeja Armados.</small>
                        </span>
                      </label>
                      <label className="space-y-1 text-sm sm:col-span-2">
                        <span className="muted">Turnos por mes (vacío o 0 = sin límite)</span>
                        <input name={`max_turnos_${p.key}`} inputMode="numeric" defaultValue={meta[p.key]?.max_turnos || ""} className={field} />
                      </label>
                      <label className="space-y-1 text-sm sm:col-span-2">
                        <span className="muted">Servicios y productos que puede cargar (vacío o 0 = sin límite). Lo de cada tienda se suma en «Servicios adicionales».</span>
                        <input name={`max_items_${p.key}`} inputMode="numeric" defaultValue={meta[p.key]?.max_items || ""} className={field} />
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="muted">Cursos incluidos (si tiene academia)</span>
                        <input name={`courses_${p.key}`} inputMode="numeric" defaultValue={meta[p.key]?.courses ?? ""} className={field} />
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="muted">Curso adicional ($ por mes)</span>
                        <input name={`course_price_${p.key}`} inputMode="numeric" defaultValue={meta[p.key]?.course_price ?? 15000} className={field} />
                      </label>
                      <div className="space-y-1.5 text-sm sm:col-span-2">
                        <b className="block font-semibold">Frases destacadas en la página de ventas (opcional, hasta 6)</b>
                        <small className="muted block">
                          Son los renglones con ✓ que se ven primero en la tarjeta de este plan, arriba de «Ver todo lo que incluye». Usalas para remarcar lo que más vende (ej.: «Te armamos la tienda»). Si dejás casilleros vacíos, se completan solos con las funciones tildadas abajo. La lista completa siempre sale de las funciones tildadas.
                        </small>
                        {Array.from({ length: 6 }, (_, i) => (
                          <input key={i} name={`bullets_${p.key}_${i}`} maxLength={70} placeholder={`Frase ${i + 1}`} defaultValue={meta[p.key]?.bullets?.[i] ?? ""} className={field} />
                        ))}
                      </div>
                    </div>
                  )}
                  {FEATURE_GROUPS.map((g) => (
                    <fieldset key={g.key} className="grid gap-2 sm:grid-cols-2">
                      <legend className="eyebrow mb-2">{g.label}</legend>
                      {FEATURES.filter((f) => f.group === g.key).map((f) => (
                        <label key={f.key} className="flex items-start gap-2.5 rounded-xl border border-[var(--hair)] bg-[var(--s1)] p-2.5 text-sm">
                          <input type="checkbox" name={`${p.key}_${f.key}`} defaultChecked={on.includes(f.key)} className="mt-0.5 h-5 w-5 accent-[var(--pk)]" />
                          <span>
                            <b className="block font-semibold">{f.label}</b>
                            <small className="muted">{f.hint}</small>
                          </span>
                        </label>
                      ))}
                    </fieldset>
                  ))}
                  <label className="flex items-start gap-2.5 rounded-xl border border-dashed border-[var(--gold-line)] p-2.5 text-sm">
                    <input type="checkbox" name={`apply_${p.key}`} className="mt-0.5 h-5 w-5 accent-[var(--pk)]" />
                    <span>
                      <b className="block">Aplicar a todas las tiendas que ya están en este plan</b>
                      <small className="muted">Borra lo que les cambiaste a mano y quedan igual que el plan ({list.filter((b) => planKey(b) === p.key).length} tiendas).</small>
                    </span>
                  </label>
                  </div>
                </details>
              );
            })}
            <div className="sticky bottom-24 z-[5]">
              <Save>💾 Guardar planes</Save>
            </div>
          </form>
        </section>
      )}

      {sec === "config" && (
      <section className="space-y-3">
      <h1 className="title-grad text-3xl">Configuración</h1>
      <p className="muted text-sm">Ajustes generales de Multi Mats que se aplican a todas las tiendas y sus paneles.</p>
      <form action={saveSupport} className="card flex flex-wrap items-end gap-2 p-4">
        <label className="min-w-0 flex-1 space-y-1 text-sm">
          <span className="muted">🛟 Tu WhatsApp de soporte (lo ven los dueños con «Soporte Mats»)</span>
          <input name="support_wa" defaultValue={cfg?.support_wa ?? ""} placeholder="5491122334455" className={field} />
        </label>
        <button className="btn btn-primary !w-auto px-4">Guardar</button>
      </form>
      <MailUsage supabase={supabase} />
      <SetupConfig supabase={supabase} saved={sp.ok_setup === "1"} />
      <form id="promo-ventas" action={saveSalesPromo} className="card scroll-mt-4 space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <span>
            <b className="block">📣 Promo emergente en la página de ventas</b>
            <small className="muted">Aparece una vez al entrar a la web de ventas. Prendela o apagala cuando quieras.</small>
          </span>
          <label className="flex shrink-0 items-center gap-2 text-sm">
            <input type="checkbox" name="p_on" defaultChecked={!!promo.on} className="h-5 w-5 accent-[var(--pk)]" /> Prendida
          </label>
        </div>
        {sp.ok_promo === "1" && <p className="text-sm text-emerald-300">Guardado. {promo.on ? "Ya se ve en la página de ventas." : "Está apagada: no se muestra."}</p>}
        <label className="block space-y-1 text-sm">
          <span className="muted">Título (máx. 50)</span>
          <input name="p_title" maxLength={50} defaultValue={String(promo.title ?? "")} placeholder="Primer mes al 50%" className={field} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="muted">Texto (máx. 180)</span>
          <textarea name="p_text" maxLength={180} rows={2} defaultValue={String(promo.text ?? "")} placeholder="Solo esta semana: activá tu tienda y pagá la mitad el primer mes." className={field} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-sm">
            <span className="muted">Texto del botón (máx. 28)</span>
            <input name="p_cta" maxLength={28} defaultValue={String(promo.cta ?? "")} placeholder="Quiero aprovecharlo" className={field} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="muted">El botón lleva a…</span>
            <select name="p_to" defaultValue={String(promo.to ?? "#planes")} className={field}>
              <option value="#planes">Los planes</option>
              <option value="/empezar">Prueba gratis (crear cuenta)</option>
              <option value="#demos">Las tiendas demo</option>
              <option value="#academia">La academia</option>
              <option value="wa">Tu WhatsApp</option>
            </select>
          </label>
        </div>
        <label className="block space-y-1 text-sm">
          <span className="muted">O pegá un link (opcional, reemplaza lo de arriba)</span>
          <input name="p_link" defaultValue={String(promo.link ?? "")} placeholder="https://…" className={field} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="muted">Imagen</span>
          <select name="p_img" defaultValue={String(promo.img ?? "")} className={field}>
            {SALES_IMGS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <button className="btn btn-primary !w-auto px-4">Guardar promo</button>
      </form>
      <VentasConfig supabase={supabase} mp={typeof sp.mp === "string" ? sp.mp : undefined} saved={sp.ok_ventas === "1"} bankSaved={sp.ok_bank === "1"} />
      <p className="card p-4 text-sm text-[var(--soft)]">
        👑 Como dueño de la plataforma tenés <b className="text-[var(--ink)]">todos los permisos</b> en cada tienda: entrás a cualquier panel desde
        «Tiendas → Panel» y podés cambiar todo, igual que su dueño.
      </p>
      </section>
      )}

      {sec === "nueva" && (
      <section id="nueva" className="card scroll-mt-4 space-y-4 p-4">
        <h1 className="title-grad text-3xl">Nueva tienda</h1>
        <form action={create} className="space-y-3">
          <Field
            label="Nombre del negocio"
            name="name"
            required
            placeholder="Estética Sofía"
          />
          <Field
            label="Identificador (va en el link)"
            name="slug"
            required
            placeholder="estetica-sofia"
            hint="Queda como mats-multi.multimats.workers.dev/estetica-sofia"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Email del dueño" name="email" type="email" required />
            <Field
              label="Contraseña inicial del dueño"
              name="password"
              type="text"
              minLength={8}
              defaultValue={tempPassword()}
              hint="Ya viene una fácil de copiar; podés cambiarla. Si el email ya tiene cuenta, se usa la suya."
            />
          </div>
          <label className="block space-y-1 text-sm">
            <span className="muted">Rubro (plantilla para arrancar)</span>
            <select name="rubro" className={field} defaultValue="">
              <option value="">Genérica (4 servicios de ejemplo)</option>
              {RUBROS.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.label}
                </option>
              ))}
            </select>
            <small className="muted block text-xs">Trae el color, los servicios, productos y fotos de la demo de ese rubro. El dueño después los cambia.</small>
          </label>
          <label className="block space-y-1 text-sm">
            <span className="muted">Plan</span>
            <select name="plan" className={field} defaultValue="free">
              {PLANS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.key === "free" ? "Prueba gratis" : planLabel(p.key, meta)}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-3 gap-3">
            <Field
              label="Días de prueba"
              name="days"
              type="number"
              min={0}
              defaultValue="15"
              hint="0 = sin vencimiento"
            />
            <Field
              label="Límite fijo de servicios"
              name="max_items"
              type="number"
              min={0}
              defaultValue=""
              hint="vacío = el de su plan"
            />
            <Field
              label="Profesionales"
              name="max_staff"
              type="number"
              min={1}
              defaultValue="1"
            />
          </div>
          <Save>Crear tienda</Save>
        </form>
      </section>
      )}

      {sec === "tiendas" && (
      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="title-grad text-3xl">Tiendas</h2>
          <span className="muted text-sm">{list.length} en total</span>
        </div>
        {list.map((b) => {
          const live = isLive(b);
          const left = daysLeft(b);
          // Velocidad (pedido Maty): solo se arma el formulario completo de la tienda abierta; el resto es una fila liviana.
          const open = sp.t === b.id || sp.saved === b.id;
          const head = (
            <>
                <span
                  aria-label={live ? "Activa" : "Inactiva"}
                  className={`h-3 w-3 shrink-0 rounded-full ${live ? "bg-emerald-400 shadow-[0_0_0_3px_rgba(52,211,153,.18)]" : "bg-red-500 shadow-[0_0_0_3px_rgba(239,68,68,.18)]"}`}
                />
                <span className="min-w-0 flex-1">
                  <b className="font-head block truncate text-[16px]">
                    {b.name}
                  </b>
                  <span className="muted block truncate text-xs">
                    /{b.slug}
                    {b.active_until
                      ? ` · ${left != null && left > 0 ? `vence ${fmtDate(b.active_until)} (${left} d)` : `venció ${fmtDate(b.active_until)}`}`
                      : " · sin vencimiento"}
                  </span>
                </span>
                <span
                  className={`text-xs font-semibold ${live ? "text-emerald-300" : "text-red-300"}`}
                >
                  {live ? "ACTIVA" : "INACTIVA"}
                </span>
                <span className="muted text-lg transition group-open:rotate-180">
                  ⌄
                </span>
            </>
          );
          if (!open)
            return (
              <Link key={b.id} id={`t-${b.id}`} href={`/plataforma?t=${b.id}#t-${b.id}`} scroll={false} prefetch={false} className="card flex items-center gap-3 p-4">
                {head}
              </Link>
            );
          return (
            <details
              key={b.id}
              id={`t-${b.id}`}
              open
              className="card group overflow-hidden"
            >
              <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                {head}
</summary>
              <div className="space-y-3 border-t border-[var(--hair)] p-4">
                {sp.saved === b.id && (
                  <p className="text-sm text-emerald-300">Cambios guardados.</p>
                )}
                <TierShift b={b} meta={meta} />
                <details className="rounded-xl border border-red-400/30 p-3">
                  <summary className="cursor-pointer text-[13px] font-semibold text-red-300">{planKey(b) === "academia" ? "Eliminar academia" : "Eliminar tienda"}</summary>
                  <form action={removeBusiness.bind(null, b.id, b.slug)} className="mt-3 space-y-2">
                    <p className="text-[12.5px] text-[var(--soft)]">
                      Se borra para siempre: servicios, turnos, clientes, academia, fotos y el usuario del dueño (su email y su WhatsApp quedan libres para otra prueba). No se puede deshacer.
                    </p>
                    <label className="block space-y-1 text-sm">
                      <span className="muted">
                        Para confirmar, escribí <b className="select-all text-[var(--ink)]">{b.slug}</b>
                      </span>
                      <input name="confirm" autoComplete="off" required className={field} />
                    </label>
                    <button className="btn !min-h-11 !w-auto border border-red-400/50 !px-4 !text-[13px] text-red-300">Eliminar para siempre</button>
                  </form>
                </details>
                <form action={update.bind(null, b.id)} className="space-y-3">
                  <span className="block text-[13px]">
                    Dueño:{" "}
                    <b className="brand">{ownerOf(b.id) || "sin dueño"}</b>
                  </span>
                  <PayChips p={b.payments} />
                  <div className="flex flex-wrap gap-2 text-sm">
                    <Link href={`/plataforma/armar/${b.id}`} className="chip !h-9 border-[var(--pk)] text-[var(--pk)]">
                      🛠️ Armar tienda
                    </Link>
                    <Link href={`/${b.slug}`} className="chip !h-9">
                      Ver tienda
                    </Link>
                    <Link href={`/${b.slug}/admin`} className="chip !h-9">
                      Entrar a su panel
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1 text-sm">
                      <span className="muted">Plan</span>
                      <select
                        name="plan"
                        defaultValue={planKey(b)}
                        className={field}
                      >
                        {PLANS.map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.key === "free" ? "Prueba gratis" : planLabel(p.key, meta)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1 text-sm">
                      <span className="muted">Estado</span>
                      <select
                        name="status"
                        defaultValue={b.status}
                        className={field}
                      >
                        <option value="active">Activa</option>
                        <option value="suspended">Pausada (no se ve)</option>
                      </select>
                    </label>
                  </div>
                  <label className="block space-y-1 text-sm">
                    <span className="muted">
                      {b.plan === "gratis" ? "Vigencia (Gratis no vence; si lo pasás a un plan pago, arranca con 30 días)" : b.plan === "free" ? "Vigencia (al vencer la prueba pasa a Gratis, no se borra nada)" : "Vigencia (se pausa sola al vencer, no se borra nada)"}
                    </span>
                    <select
                      name="vigencia"
                      defaultValue="keep"
                      className={field}
                    >
                      <option value="keep">
                        {b.active_until
                          ? `Dejar como está (vence ${fmtDate(b.active_until)})`
                          : "Dejar como está (sin vencimiento)"}
                      </option>
                      <option value="15">15 días desde hoy</option>
                      <option value="30">30 días desde hoy</option>
                      <option value="60">60 días desde hoy</option>
                      <option value="90">90 días desde hoy</option>
                      <option value="365">1 año desde hoy</option>
                      <option value="none">Sin vencimiento</option>
                    </select>
                  </label>
                  {b.plan === "gratis" && (
                    <p className="muted text-[12.5px]">En Gratis, los turnos, servicios, profesionales, fotos y mails salen de Planes → Gratis. Acá solo cuenta el «Límite fijo de servicios», si querés darle más a esta tienda.</p>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <Field
                      label="Servicios adicionales"
                      name="extra_items"
                      type="number"
                      min={0}
                      defaultValue={b.extra_items ?? 0}
                      hint="se suman al límite de su plan"
                    />
                    <Field
                      label="Límite fijo de servicios"
                      name="max_items"
                      type="number"
                      min={0}
                      defaultValue={b.max_items ?? ""}
                      hint="vacío = plan + adicionales"
                    />
                    <Field
                      label="Profesionales del turnero"
                      name="max_staff"
                      type="number"
                      min={1}
                      defaultValue={b.max_staff ?? 1}
                    />
                    <Field
                      label="Máx. cursos de la academia"
                      name="max_courses"
                      type="number"
                      min={0}
                      defaultValue={b.max_courses ?? ""}
                      hint="vacío = sin límite"
                    />
                    <Field
                      label="Fotos por producto o servicio"
                      name="max_photos"
                      type="number"
                      min={1}
                      max={8}
                      defaultValue={b.max_photos ?? 2}
                      hint="de 1 a 8 · se ve en el panel de la tienda"
                    />
                  </div>
                  <label className="block space-y-1 text-sm">
                    <span className="eyebrow">Funciones de esta tienda</span>
                    <select
                      name="preset"
                      defaultValue=""
                      className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]"
                    >
                      <option value="">Como las tildo abajo</option>
                      <option value="plan">Todo según el plan elegido</option>
                      <option value="all">Prender todo</option>
                      <option value="none">Apagar todo</option>
                    </select>
                    <small className="muted block">Solo cambia esta tienda. Las demás no se tocan.</small>
                  </label>
                  {FEATURE_GROUPS.map((g) => (
                    <fieldset key={g.key} className="grid gap-2 sm:grid-cols-2">
                      <legend className="eyebrow mb-2">{g.label}</legend>
                      {FEATURES.filter((f) => f.group === g.key).map((f) => (
                        <label
                          key={f.key}
                          className="flex items-start gap-2.5 rounded-xl border border-[var(--hair)] bg-[var(--s1)] p-2.5 text-sm"
                        >
                          <input
                            type="checkbox"
                            name={`f_${f.key}`}
                            defaultChecked={hasFeature(b, f.key)}
                            className="mt-0.5 h-4 w-4 accent-[var(--pk)]"
                          />
                          <span>
                            <b className="block font-semibold">
                              {f.label}
                              {(f as { soon?: boolean }).soon && (
                                <span className="ml-1.5 rounded-full border border-[var(--hair2)] px-1.5 py-px text-[10px] font-medium text-[var(--pk)]">
                                  en camino
                                </span>
                              )}
                            </b>
                            <small className="muted">{f.hint}</small>
                          </span>
                        </label>
                      ))}
                    </fieldset>
                  ))}
                  <Save>Guardar</Save>
                </form>
                <form
                  action={setPassword.bind(null, b.id)}
                  className="flex flex-wrap items-end gap-2 border-t border-[var(--hair)] pt-3"
                >
                  <label className="min-w-0 flex-1 space-y-1 text-sm">
                    <span className="muted">Nueva contraseña del dueño</span>
                    <input
                      name="password"
                      type="text"
                      minLength={8}
                      required
                      defaultValue={tempPassword()}
                      placeholder="mínimo 8 caracteres"
                      className={field}
                    />
                  </label>
                  <button className="btn btn-outline !min-h-11 !w-auto !px-4 !text-[13px]">
                    Cambiar contraseña
                  </button>
                </form>
              </div>
            </details>
          );
        })}
      </section>
      )}
    </>
  );
}

/** Medios de pago de una tienda: Mats solo ve si están listos, nunca los datos (son del dueño). */
function PayChips({ p }: { p: Business["payments"] }) {
  const pay = p ?? {};
  const rows: [string, boolean][] = [
    ["Transferencia", pay.transfer !== false && Boolean(pay.alias || pay.cbu || pay.cvu)],
    ["MP automático", Boolean(pay.mpauto)],
    ["Link MP", Boolean(pay.mplink)],
  ];
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-[12px]">
      <span className="muted">🔒 Cobros:</span>
      {rows.map(([t, on]) => (
        <span key={t} className={`rounded-full border px-2 py-0.5 ${on ? "border-emerald-400/40 text-emerald-300" : "border-[var(--hair2)] text-[var(--soft)]"}`}>
          {on ? "●" : "○"} {t}
        </span>
      ))}
    </span>
  );
}

/** Plan de la tienda con botones para subirla o bajarla al plan de al lado (orden de «Planes»). */
function TierShift({ b, meta }: { b: Business; meta: PlanMeta }) {
  if (b.plan === "gratis")
    return (
      <div className="rounded-xl border border-[var(--hair)] bg-[var(--s1)] p-3 text-sm">
        <small className="muted block text-[11px] uppercase tracking-[.12em]">Plan</small>
        <b>{planLabel("gratis", meta)}</b> <span className="muted">· sin vencimiento</span>
        <p className="muted mt-1 text-[11.5px]">Si paga desde su panel, sube solo al plan que elija. Para cambiarlo a mano, elegí el plan abajo y guardá.</p>
      </div>
    );
  const order = Object.entries(meta)
    .filter(([, v]) => v?.label && Number(v.price) > 0)
    .sort((x, y) => (x[1].order ?? 9) - (y[1].order ?? 9))
    .map(([k]) => k);
  const tier = b.tier || "pro";
  const i = order.indexOf(tier);
  const down = i > 0 ? order[i - 1] : null;
  const up = i >= 0 && i < order.length - 1 ? order[i + 1] : null;
  const price = (k: string) => `$${Number(meta[k]?.price ?? 0).toLocaleString("es-AR")}`;
  return (
    <div className="space-y-2 rounded-xl border border-[var(--hair)] bg-[var(--s1)] p-3 text-sm">
      <span className="block">
        <small className="muted block text-[11px] uppercase tracking-[.12em]">Plan</small>
        <b>{meta[tier]?.label ?? tier}</b>{" "}
        <span className="muted">
          · {price(tier)}/mes{b.plan === "free" ? (b.buy_at ? " · pago sin acreditar" : " · en prueba") : ""}
        </span>
      </span>
      {b.next_cfg?.tier && <p className="text-[12px] text-[var(--soft)]">Bajada programada a {meta[b.next_cfg.tier]?.label ?? b.next_cfg.tier} en la próxima renovación.</p>}
      {b.chg?.tier && (
        <p className="text-[12px] text-[var(--soft)]">
          Esperando el pago de la subida a {meta[b.chg.tier]?.label ?? b.chg.tier} (${Number(b.chg.amount ?? 0).toLocaleString("es-AR")}).
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <form action={shiftTier.bind(null, b.id, down ?? "")}>
          <button disabled={!down} className="btn btn-outline !min-h-10 w-full !px-2 !text-[13px] disabled:opacity-35">
            ▼ Bajar{down ? ` a ${meta[down]?.label}` : ""}
          </button>
        </form>
        <form action={shiftTier.bind(null, b.id, up ?? "")}>
          <button disabled={!up} className="btn btn-primary !min-h-10 w-full !px-2 !text-[13px] disabled:opacity-35">
            ▲ Subir{up ? ` a ${meta[up]?.label}` : ""}
          </button>
        </form>
      </div>
      <p className="muted text-[11.5px]">
        Cambia el plan al instante sin tocar el vencimiento. Si el cliente lo pide desde su panel, la subida se cobra sola (la diferencia por los días que faltan) y la bajada rige al renovar.
      </p>
    </div>
  );
}
