/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MatsBrand } from "@/components/mats-brand";
import { refreshStore } from "@/lib/business";
import { hasFeature } from "@/lib/features";
import { formatPrice } from "@/lib/format";
import { RUBROS } from "@/lib/rubros";
import { copyItems, designOf, pasteItems, presetDays, REQ_STATUS, SEED, HOURS_PRESETS, type SetupRequest } from "@/lib/setup";
import { createClient } from "@/lib/supabase/server";
import { waLink } from "@/lib/whatsapp";
import type { Business, Item } from "@/types/db";
import { BatchPhotos } from "./batch-photos";
import { PricePhoto } from "@/components/price-photo";

export const metadata = { title: "Armar tienda · Panel maestro" };

type Sb = Awaited<ReturnType<typeof createClient>>;
const MAX_PHOTOS = 8;
async function platform() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims) redirect("/login?next=/plataforma");
  const { data: ok } = await supabase.rpc("is_platform_admin");
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  return supabase;
}

async function loadBiz(supabase: Sb, id: string) {
  const { data } = await supabase.from("businesses").select("*").eq("id", id).maybeSingle();
  if (!data) redirect("/plataforma");
  return data as Business;
}

function done(id: string, msg: string): never {
  redirect(`/plataforma/armar/${id}?ok=${encodeURIComponent(msg)}`);
}
function fail(id: string, msg: string): never {
  redirect(`/plataforma/armar/${id}?err=${encodeURIComponent(msg.slice(0, 160))}`);
}

async function after(biz: Business) {
  refreshStore(biz.slug, biz.id);
  revalidatePath(`/${biz.slug}`, "layout");
}

async function applyTemplate(id: string, form: FormData) {
  "use server";
  const supabase = await platform();
  const biz = await loadBiz(supabase, id);
  const rubro = String(form.get("rubro") ?? "");
  const { data: demo } = await supabase.from("businesses").select("id,brand").eq("slug", rubro).maybeSingle();
  if (!demo || !RUBROS.some((r) => r.slug === rubro)) fail(id, "Elegí un rubro.");
  let n = 0;
  try {
    n = await copyItems(supabase, biz, demo.id, form.get("replace") === "on");
  } catch (e) {
    fail(id, (e as Error).message);
  }
  // Color y estilo de la demo, sin tocar logo, banner ni textos de la tienda.
  const keep = designOf(demo.brand);
  await supabase.from("businesses").update({ brand: { ...(biz.brand as object), ...keep } }).eq("id", id);
  await after(biz);
  done(id, `Listo: se cargaron ${n} servicios y productos de la plantilla. Ahora cambiá nombres, precios y fotos.`);
}

async function copyFrom(id: string, form: FormData) {
  "use server";
  const supabase = await platform();
  const biz = await loadBiz(supabase, id);
  const from = String(form.get("from") ?? "");
  if (!from || from === id) fail(id, "Elegí otra tienda.");
  let n = 0;
  try {
    if (form.get("items") === "on") n = await copyItems(supabase, biz, from, form.get("replace") === "on");
  } catch (e) {
    fail(id, (e as Error).message);
  }
  if (form.get("design") === "on") {
    const { data: src } = await supabase.from("businesses").select("brand").eq("id", from).maybeSingle();
    const keep = designOf(src?.brand, ["primary", "accent", "theme", "palette", "panelPalette", "font", "bg", "bgDim", "layout"]);
    await supabase.from("businesses").update({ brand: { ...(biz.brand as object), ...keep } }).eq("id", id);
  }
  await after(biz);
  done(id, `Listo: ${n ? `${n} servicios y productos copiados` : "nada de servicios"}${form.get("design") === "on" ? " y el diseño copiado" : ""}. Clientes, turnos y cobros nunca se copian.`);
}

async function pasteList(id: string, form: FormData) {
  "use server";
  const supabase = await platform();
  const biz = await loadBiz(supabase, id);
  const kind: Item["kind"] = form.get("kind") === "product" ? "product" : "service";
  let made = 0;
  let found = 0;
  try {
    [made, found] = await pasteItems(supabase, biz, String(form.get("list") ?? ""), { category: String(form.get("category") ?? ""), kind, replace: form.get("replace") === "on" });
  } catch (e) {
    fail(id, (e as Error).message);
  }
  if (!found) fail(id, "No encontré servicios con precio. Poné un servicio por renglón, por ejemplo: Lifting de pestañas $18.000 60 min");
  if (!made) fail(id, "La tienda ya llegó a su máximo de servicios. Subilo en el panel maestro.");
  await after(biz);
  done(id, `Listo: se crearon ${made} ${kind === "service" ? "servicios" : "productos"}${found > made ? ` (${found - made} no entraron por el máximo de la tienda)` : ""}.`);
}

/** Fotos en lote: cada foto subida va al servicio elegido (se suma a las que ya tiene, hasta el máximo). */
async function assignPhotos(id: string, form: FormData) {
  "use server";
  const supabase = await platform();
  const biz = await loadBiz(supabase, id);
  const max = Math.min(MAX_PHOTOS, Math.max(1, biz.max_photos ?? 2));
  const urls = form.getAll("url").map(String);
  const to = form.getAll("to").map(String);
  const by = new Map<string, string[]>();
  urls.forEach((u, i) => {
    if (!to[i] || !u.includes(`/media/${id}/`)) return;
    by.set(to[i], [...(by.get(to[i]) ?? []), u]);
  });
  let n = 0;
  for (const [itemId, list] of by) {
    const { data: it } = await supabase.from("items").select("media").eq("id", itemId).eq("business_id", id).maybeSingle();
    if (!it) continue;
    const media = [...((it.media as Item["media"]) ?? []), ...list.map((url) => ({ url, type: "image" as const }))].slice(0, max);
    const { error } = await supabase.from("items").update({ media }).eq("id", itemId).eq("business_id", id);
    if (!error) n += list.length;
  }
  await after(biz);
  done(id, n ? `Listo: ${n} fotos puestas en sus servicios.` : "No se asignó ninguna foto: elegí a qué servicio va cada una.");
}

/** Estado del pedido de armado del cliente. */
async function setReqStatus(id: string, reqId: string, status: SetupRequest["status"]) {
  "use server";
  const supabase = await platform();
  if (!(status in REQ_STATUS)) fail(id, "Estado inválido.");
  await supabase.from("setup_requests").update({ status, updated_at: new Date().toISOString() }).eq("id", reqId).eq("business_id", id);
  done(id, `Pedido pasado a «${REQ_STATUS[status].label}».`);
}

/** Usa el logo, el banner y el color que mandó el cliente en su pedido. */
async function applyReqBrand(id: string, form: FormData) {
  "use server";
  const supabase = await platform();
  const biz = await loadBiz(supabase, id);
  const ok = (u: string) => /^https:\/\//.test(u) && u.includes(`/media/${id}/`);
  const logo = String(form.get("logo") ?? "");
  const cover = String(form.get("cover") ?? "");
  const color = String(form.get("color") ?? "");
  const brand = { ...(biz.brand as object) } as Record<string, unknown>;
  if (ok(logo)) brand.logo = logo;
  if (ok(cover)) brand.cover = cover;
  if (/^#[0-9a-fA-F]{6}$/.test(color)) Object.assign(brand, { primary: color, accent: color, palette: color });
  await supabase.from("businesses").update({ brand }).eq("id", id);
  await after(biz);
  done(id, "Listo: logo, banner y color del pedido aplicados.");
}

/** Aplica el horario que eligió el cliente (también a sus profesionales). */
async function applyReqHours(id: string, form: FormData) {
  "use server";
  const supabase = await platform();
  const biz = await loadBiz(supabase, id);
  const days = presetDays(String(form.get("hours") ?? ""));
  if (!days) fail(id, "Ese horario es personalizado: cargalo a mano en Turnos.");
  await supabase.from("businesses").update({ booking: { ...biz.booking, days } }).eq("id", id);
  const { data: staff } = await supabase.from("staff").select("id,hours").eq("business_id", id).eq("active", true);
  for (const s of staff ?? []) await supabase.from("staff").update({ hours: { days, off: ((s.hours ?? {}) as { off?: string[] }).off ?? [] } }).eq("id", s.id);
  await after(biz);
  done(id, "Listo: horarios aplicados a la tienda y a sus profesionales.");
}

/** Cursos en lote: cada renglón con un link (YouTube, Vimeo, Drive, Loom, Bunny) es una clase, en orden. */
async function bulkLessons(id: string, form: FormData) {
  "use server";
  const supabase = await platform();
  const biz = await loadBiz(supabase, id);
  const cid = String(form.get("course") ?? "");
  const mod = String(form.get("mod") ?? "").trim().slice(0, 60) || "Módulo 1";
  const [{ data: cfg }, { data: priv }] = await Promise.all([
    supabase.from("academia_cfg").select("val").eq("business_id", id).eq("key", "state").maybeSingle(),
    supabase.from("academia_lessons").select("val,comu").eq("business_id", id).maybeSingle(),
  ]);
  const state = (cfg?.val ?? {}) as { courses?: { id: string; t?: string }[]; lessons?: Lesson[] };
  if (!state.courses?.some((c) => c.id === cid)) fail(id, "Elegí un curso de la academia (creálo primero en el panel de la academia).");
  const full = (Array.isArray(priv?.val) ? priv.val : (state.lessons ?? [])) as Lesson[];
  const lines = String(form.get("links") ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 120);
  const start = full.filter((l) => l.cid === cid).length;
  const now = Date.now();
  const added: Lesson[] = [];
  lines.forEach((line) => {
    const m = line.match(/https?:\/\/\S+/);
    if (!m) return;
    const t = line.replace(m[0], "").replace(/^[\s\-–|:·.\d)]+|[\s\-–|:·]+$/g, "").trim();
    added.push({ id: `l${now + added.length}`, cid, mod, t: (t || `Clase ${start + added.length + 1}`).slice(0, 140), type: "yt", v: m[0] });
  });
  if (!added.length) fail(id, "No encontré links. Poné una clase por renglón: «Título de la clase | https://youtu.be/…».");
  const all = [...full, ...added];
  const pub = all.map(({ id: lid, cid: c, mod: md, t, type }) => ({ id: lid, cid: c, mod: md, t, type }));
  const e1 = await supabase.from("academia_lessons").upsert({ business_id: id, val: all, comu: priv?.comu ?? {}, updated_at: new Date().toISOString() });
  if (e1.error) fail(id, e1.error.message);
  const e2 = await supabase.from("academia_cfg").update({ val: { ...state, lessons: pub }, updated_at: new Date().toISOString() }).eq("business_id", id).eq("key", "state");
  if (e2.error) fail(id, e2.error.message);
  await after(biz);
  done(id, `Listo: ${added.length} clases sumadas a «${state.courses?.find((c) => c.id === cid)?.t ?? "el curso"}». Si el dueño tiene el panel de la academia abierto, que lo recargue.`);
}
type Lesson = { id: string; cid: string; mod?: string; t: string; type: string; v?: string };

export default function Page({ params, searchParams }: PageProps<"/plataforma/armar/[id]">) {
  return (
    <main className="store mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 pb-28 pt-6 lg:max-w-4xl">
      <div className="flex items-center justify-between">
        <MatsBrand link className="w-28" />
        <Link href="/plataforma" className="chip !h-9 !px-3 text-sm">
          ← Panel maestro
        </Link>
      </div>
      <Suspense fallback={<p className="muted text-sm">Cargando…</p>}>
        <Armar params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Armar({ params, searchParams }: Pick<PageProps<"/plataforma/armar/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await platform();
  const biz = await loadBiz(supabase, id);
  const [{ data: itemRows }, { data: staffRows }, { data: others }, { data: owners }, { data: signup }, { data: reqRow }, { data: acaCfg }] = await Promise.all([
    supabase.from("items").select("id,name,kind,price,media,category,descr").eq("business_id", id).eq("active", true).order("sort").order("created_at", { ascending: false }),
    supabase.from("staff").select("id,name,hours").eq("business_id", id).eq("active", true),
    supabase.from("businesses").select("id,name,slug").neq("id", id).order("name"),
    supabase.rpc("platform_owners"),
    supabase.from("signups").select("phone,owner").eq("business_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("setup_requests").select("*").eq("business_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    hasFeature(biz, "academia") ? supabase.from("academia_cfg").select("val").eq("business_id", id).eq("key", "state").maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const req = reqRow as SetupRequest | null;
  const rd = req?.data ?? {};
  const courses = (((acaCfg?.val ?? {}) as { courses?: { id: string; t?: string; tipo?: string }[] }).courses ?? []).filter((c) => c.tipo !== "presencial");
  const items = (itemRows ?? []) as Pick<Item, "id" | "name" | "kind" | "price" | "media" | "category" | "descr">[];
  const own = (u?: string) => !!u && !u.startsWith("/brand/") && !u.includes("onrender.com");
  const real = items.filter((i) => !SEED.includes(i.name));
  const p = biz.payments ?? {};
  const payOk = (p.transfer !== false && Boolean(p.alias || p.cbu || p.cvu)) || Boolean(p.mpauto) || Boolean(p.mplink);
  const daysOn = Object.values(biz.booking?.days ?? {}).some((d) => (d as { on?: boolean })?.on);
  const ownerEmail = (owners ?? []).find((o) => o.business_id === id)?.email ?? "";
  const phone = String(biz.contact?.whatsapp || signup?.phone || "");
  const firstName = String(signup?.owner ?? "").split(" ")[0];
  const host = "https://mats-multi.multimats.workers.dev";

  const checks: [string, boolean, string][] = [
    ["Logo propio", own(biz.brand?.logo), `/${biz.slug}/admin/marca`],
    ["Banner propio", own(biz.brand?.cover), `/${biz.slug}/admin/marca`],
    [`Servicios cargados (${real.length})`, real.length > 0, `/${biz.slug}/admin/catalogo`],
    [`Servicios con foto (${real.filter((i) => i.media?.length).length} de ${real.length})`, real.length > 0 && real.every((i) => i.media?.length), "#fotos"],
    [`Servicios con precio`, real.length > 0 && real.every((i) => Number(i.price) > 0), `/${biz.slug}/admin/catalogo`],
    [`Profesional con horario (${staffRows?.length ?? 0})`, (staffRows?.length ?? 0) > 0, `/${biz.slug}/admin/agenda?v=config`],
    ["Días y horarios de la tienda", daysOn, `/${biz.slug}/admin/agenda?v=config`],
    ["WhatsApp de la tienda", Boolean(biz.contact?.whatsapp), `/${biz.slug}/admin/marca`],
    ["Medios de pago (los carga el dueño)", payOk, ""],
  ];
  const ready = checks.filter((c) => c[1]).length;
  const msg = `¡Hola${firstName ? ` ${firstName}` : ""}! 🎉 Tu tienda ${biz.name} ya está armada y lista en Multi Mats.\n\n🏪 Mirala acá: ${host}/${biz.slug}\n🔐 Tu panel: ${host}/login?next=/${biz.slug}/admin\n📧 Tu usuario: ${ownerEmail}\n\nTe queda un solo paso, que es solo tuyo: cargar cómo te pagan (alias o Mercado Pago) en Más → Cómo te pagan. Por seguridad, esos datos no los vemos ni los tocamos nosotros.\n\nSi no recordás tu clave, tocá «¿Olvidaste tu clave?» al entrar. ¡Cualquier duda, escribime por acá!`;
  const field = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";

  return (
    <>
      <div className="space-y-1">
        <p className="eyebrow">Armar tienda</p>
        <h1 className="title-grad text-3xl">{biz.name}</h1>
        <p className="muted text-sm">
          /{biz.slug} · dueño: {ownerEmail || "sin dueño"} ·{" "}
          <Link href={`/${biz.slug}`} target="_blank" className="brand underline">
            Ver tienda
          </Link>{" "}
          ·{" "}
          <Link href={`/${biz.slug}/admin`} className="brand underline">
            Entrar a su panel
          </Link>
        </p>
      </div>
      {typeof sp.ok === "string" && <p className="card border-emerald-400/40 p-3 text-sm text-emerald-200">✅ {sp.ok}</p>}
      {typeof sp.err === "string" && <p className="card border-red-400/40 p-3 text-sm text-red-300">{sp.err}</p>}

      {/* Checklist de entrega */}
      <section className="card space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <b className="text-lg">Lista para entregar</b>
          <b className={ready === checks.length ? "text-emerald-300" : "text-[var(--pk)]"}>
            {ready} de {checks.length}
          </b>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-[var(--pk)]" style={{ width: `${Math.round((ready / checks.length) * 100)}%` }} />
        </div>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {checks.map(([t, ok, href]) => (
            <li key={t} className="flex items-center gap-2 text-[13.5px]">
              <span className={ok ? "text-emerald-300" : "text-red-300"}>{ok ? "✓" : "○"}</span>
              {href && !ok ? (
                <Link href={href} className="underline-offset-4 hover:underline">
                  {t}
                </Link>
              ) : (
                <span className={ok ? "" : "text-[var(--soft)]"}>{t}</span>
              )}
            </li>
          ))}
        </ul>
        {phone ? (
          <a href={waLink(phone, msg)} target="_blank" rel="noreferrer" className="btn btn-primary !min-h-12">
            💬 Entregar al cliente por WhatsApp
          </a>
        ) : (
          <p className="muted text-[13px]">Para entregar por WhatsApp, cargá el WhatsApp de la tienda en su Marca.</p>
        )}
        <p className="muted text-[12px]">El mensaje lleva el link de la tienda, el del panel y su usuario. Los medios de pago los carga el dueño: Mats no los ve.</p>
      </section>

      {/* Pedido del cliente (configuración incluida) */}
      {req && (
        <section className="card space-y-3 border-[var(--pk)] p-4">
          <div className="flex items-center justify-between gap-3">
            <b className="text-lg">📥 Pedido del cliente</b>
            <b className={`text-[13px] ${REQ_STATUS[req.status].tone}`}>{REQ_STATUS[req.status].label}</b>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            {(Object.keys(REQ_STATUS) as SetupRequest["status"][])
              .filter((k) => k !== req.status)
              .map((k) => (
                <form key={k} action={setReqStatus.bind(null, id, req.id, k)}>
                  <button className="chip !h-9">→ {REQ_STATUS[k].label}</button>
                </form>
              ))}
          </div>
          <dl className="grid gap-x-4 gap-y-1 text-[13.5px] sm:grid-cols-2">
            <div>
              <dt className="muted inline">Rubro: </dt>
              <dd className="inline">{RUBROS.find((r) => r.slug === rd.rubro)?.label ?? (rd.rubro || "—")}</dd>
            </div>
            <div>
              <dt className="muted inline">Horarios: </dt>
              <dd className="inline">{HOURS_PRESETS.find((h) => h.key === rd.hours)?.label ?? "—"}{rd.hours_txt ? ` · ${rd.hours_txt}` : ""}</dd>
            </div>
            <div>
              <dt className="muted inline">Instagram: </dt>
              <dd className="inline">{rd.instagram || "—"}</dd>
            </div>
            <div>
              <dt className="muted inline">Color: </dt>
              <dd className="inline-flex items-center gap-1.5">{rd.color ? <><i className="inline-block h-4 w-4 rounded" style={{ background: rd.color }} /> {rd.color}</> : "—"}</dd>
            </div>
          </dl>
          {rd.notes && <p className="whitespace-pre-line rounded-xl bg-[var(--s1)] p-3 text-[13.5px]">{rd.notes}</p>}
          {(rd.logo || rd.cover || rd.color) && (
            <form action={applyReqBrand.bind(null, id)} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="logo" value={rd.logo ?? ""} />
              <input type="hidden" name="cover" value={rd.cover ?? ""} />
              <input type="hidden" name="color" value={rd.color ?? ""} />
              {rd.logo && <img src={rd.logo} alt="Logo" className="h-14 max-w-32 rounded-lg bg-black/40 object-contain p-1" />}
              {rd.cover && <img src={rd.cover} alt="Banner" className="h-14 w-24 rounded-lg object-cover" />}
              <button className="btn btn-outline !min-h-10 !w-auto !px-4 !text-[13px]">Usar logo, banner y color del pedido</button>
            </form>
          )}
          {rd.hours && rd.hours !== "custom" && (
            <form action={applyReqHours.bind(null, id)}>
              <input type="hidden" name="hours" value={rd.hours} />
              <button className="btn btn-outline !min-h-10 !w-auto !px-4 !text-[13px]">Aplicar horario «{HOURS_PRESETS.find((h) => h.key === rd.hours)?.label}»</button>
            </form>
          )}
          <p className="muted text-[12px]">Su lista ya está pegada en el paso 2 y sus fotos en el paso 3, listas para asignar. Al terminar, pasalo a «Para revisar» o «Entregado».</p>
        </section>
      )}

      {/* 1. Plantilla por rubro */}
      <form action={applyTemplate.bind(null, id)} className="card space-y-3 p-4">
        <b className="block text-lg">1. Plantilla por rubro</b>
        <p className="muted text-[13px]">Carga los servicios de la demo del rubro, con fotos, fichas, duración y precio, más su color. No toca el logo ni el banner. Después ajustás nombres y precios.</p>
        <select name="rubro" required defaultValue="" className={field}>
          <option value="" disabled>
            Elegí el rubro…
          </option>
          {RUBROS.map((r) => (
            <option key={r.slug} value={r.slug}>
              {r.label}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="replace" defaultChecked={real.length === 0} className="h-5 w-5 accent-[var(--pk)]" /> Ocultar los servicios que tiene ahora (no se borran)
        </label>
        <button className="btn btn-primary !min-h-11">Cargar plantilla</button>
      </form>

      {/* 2. Pegar lista */}
      <form action={pasteList.bind(null, id)} className="card space-y-3 p-4">
        <b className="block text-lg">2. Pegar la lista de precios del cliente</b>
        <PricePhoto business={id} className="btn btn-outline !min-h-11 w-full" maxPhotos={biz.max_photos} rubro={biz.brand?.wz?.rubro ?? ""} />
        <p className="muted text-[13px]">
          Copiá la lista tal como te la mandó (WhatsApp, Instagram, una nota) y pegala. Un servicio por renglón. Un renglón sin precio, como «Pestañas:», es una categoría. La duración se toma si dice «60 min» o «1 h 30»; si no, queda en 60 minutos.
        </p>
        <textarea name="list" rows={7} required defaultValue={rd.list ?? ""} placeholder={"Pestañas:\nLifting de pestañas $18.000 60 min\nExtensiones clásicas 25000 1 h 30\nUñas:\nEsmaltado semipermanente $12.500"} className={field} />
        <div className="grid gap-2 sm:grid-cols-2">
          <select name="kind" defaultValue="service" className={field}>
            <option value="service">Son servicios con turno</option>
            <option value="product">Son productos</option>
          </select>
          <input name="category" maxLength={40} placeholder="Categoría si la lista no trae (ej: Cabello)" className={field} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="replace" className="h-5 w-5 accent-[var(--pk)]" /> Ocultar los servicios que tiene ahora (no se borran)
        </label>
        <button className="btn btn-primary !min-h-11">Crear servicios</button>
      </form>

      {/* 3. Fotos en lote */}
      <section id="fotos" className="card scroll-mt-4 space-y-3 p-4">
        <b className="block text-lg">3. Fotos en lote</b>
        <p className="muted text-[13px]">Subí todas las fotos juntas y elegí a qué servicio va cada una. Se achican solas a WebP para cuidar el espacio gratis. Cada servicio admite hasta {Math.min(MAX_PHOTOS, Math.max(1, biz.max_photos ?? 2))} fotos.</p>
        <BatchPhotos businessId={id} items={items.map((i) => ({ id: i.id, name: i.name, n: i.media?.length ?? 0 }))} action={assignPhotos.bind(null, id)} preset={rd.photos ?? []} />
      </section>

      {/* 4. Copiar de otra tienda */}
      <form action={copyFrom.bind(null, id)} className="card space-y-3 p-4">
        <b className="block text-lg">4. Copiar de otra tienda</b>
        <p className="muted text-[13px]">Para clientes con varias sucursales o negocios parecidos. Nunca se copian clientes, turnos ni medios de pago.</p>
        <select name="from" required defaultValue="" className={field}>
          <option value="" disabled>
            Elegí la tienda…
          </option>
          {(others ?? []).map((o) => (
            <option key={o.id} value={o.id}>
              {o.name} (/{o.slug})
            </option>
          ))}
        </select>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="items" defaultChecked className="h-5 w-5 accent-[var(--pk)]" /> Servicios y productos
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="design" className="h-5 w-5 accent-[var(--pk)]" /> Diseño (colores, letra y orden)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="replace" className="h-5 w-5 accent-[var(--pk)]" /> Ocultar los de ahora
          </label>
        </div>
        <button className="btn btn-primary !min-h-11">Copiar</button>
      </form>

      {/* Cursos en lote (academia) */}
      {hasFeature(biz, "academia") && (
        <form action={bulkLessons.bind(null, id)} className="card space-y-3 p-4">
          <b className="block text-lg">🎓 Cursos en lote</b>
          <p className="muted text-[13px]">Pegá las clases de un curso, una por renglón: «Título de la clase | link». Sirven links de YouTube (no listado), Vimeo, Drive, Loom o Bunny. Se suman en orden al final del curso.</p>
          {courses.length ? (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                <select name="course" required defaultValue="" className={field}>
                  <option value="" disabled>
                    Elegí el curso…
                  </option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.t ?? c.id}
                    </option>
                  ))}
                </select>
                <input name="mod" maxLength={60} placeholder="Módulo (ej: Módulo 1: Bases)" className={field} />
              </div>
              <textarea name="links" rows={6} required placeholder={"Bienvenida al curso | https://youtu.be/xxxx\nMateriales | https://youtu.be/yyyy\nTécnica paso a paso | https://vimeo.com/123"} className={field} />
              <button className="btn btn-primary !min-h-11">Sumar clases</button>
            </>
          ) : (
            <p className="text-[13px]">
              Primero creá el curso en el{" "}
              <a href={`/${biz.slug}/academia#/panel`} className="brand underline">
                panel de la academia
              </a>{" "}
              (Cursos → Crear curso) y después volvé para cargar todas las clases juntas.
            </p>
          )}
        </form>
      )}

      {/* 5. Lo que queda: a mano en su panel */}
      <section className="card space-y-2 p-4">
        <b className="block text-lg">5. Logo, banner, textos y horarios</b>
        <p className="muted text-[13px]">Se cargan en el panel de la tienda, con todos los permisos de Mats.</p>
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href={`/${biz.slug}/admin/marca`} className="chip !h-10">
            🎨 Logo, banner y textos
          </Link>
          <Link href={`/${biz.slug}/admin/agenda?v=config`} className="chip !h-10">
            🗓️ Horarios y profesionales
          </Link>
          <Link href={`/${biz.slug}/admin/catalogo`} className="chip !h-10">
            💅 Servicios y fichas
          </Link>
          {hasFeature(biz, "academia") && (
            <Link href={`/${biz.slug}/academia#/panel`} className="chip !h-10">
              🎓 Academia
            </Link>
          )}
        </div>
      </section>

      {items.length > 0 && (
        <section className="card space-y-2 p-4">
          <b className="block">Servicios y productos de la tienda ({items.length})</b>
          <ul className="divide-y divide-[var(--hair)] text-[13.5px]">
            {items.slice(0, 60).map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 py-1.5">
                <span className="min-w-0 truncate">
                  {i.media?.length ? "🖼️" : "▫️"} {i.name} <small className="muted">· {i.category}</small>
                </span>
                <b className="shrink-0">{formatPrice(Number(i.price), biz.currency)}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
