import Link from "next/link";
import { betaOn } from "@/lib/beta";
import { RulesWizard } from "@/components/rules-wizard";
import { hasFeature } from "@/lib/features";
import { Suspense } from "react";
import Loading from "@/app/[slug]/admin/loading";
import { BrandWriter } from "@/components/brand-writer";
import { BrandMaker } from "@/components/brand-maker";
import { NoAccess, Save } from "@/components/form";
import { requireMember } from "@/lib/admin";
import { guideFor } from "@/lib/guide";
import { RUBROS } from "@/lib/rubros";
import { WELCOME_MAX } from "@/lib/texts";
import { DAY_KEYS, DAY_LABEL, HOURS_PRESETS, maxItemsOf, setupIncluded, staffFor } from "@/lib/setup";
import type { Business, DaySchedule, Item, Staff } from "@/types/db";
import { PricePhoto } from "@/components/price-photo";
import { photoOn } from "@/lib/price-photo";
import { finish, leave, stepCobro, stepDatos, stepEquipo, stepHorarios, stepMarca, stepPrecios, stepRubro } from "./actions";
import { NewRows, PriceRow, type WzItem } from "./rows";

export const metadata = { title: "Armá tu tienda" };

const STEPS = [
  { t: "Tu rubro", min: 1 },
  { t: "Tu negocio", min: 3 },
  { t: "Tu logo", min: 3 },
  { t: "Tu equipo", min: 2 },
  { t: "Tus precios", min: 10 },
  { t: "Tus horarios", min: 3 },
  { t: "Cómo te pagan", min: 5 },
  { t: "¡Listo!", min: 2 },
];
const ICON: Record<string, string> = { demo: "💅", "aura-estetica": "✨", "fox-barber": "💈", "clinica-vitalis": "🦷", "lingua-idiomas": "📚", "bloom-yoga": "🧘" };
/** Fotos para armar el banner: las de cada rubro (son de uso libre, ya en la web). */
const PHOTO_OF: Record<string, string> = {
  demo: "/demo/aura-estetica/trabajo-1.jpg",
  "aura-estetica": "/demo/aura-estetica/cover.jpg",
  "fox-barber": "/demo/fox-barber/cover.jpg",
  "clinica-vitalis": "/demo/clinica-vitalis/cover.jpg",
  "lingua-idiomas": "/demo/lingua-idiomas/cover.jpg",
  "bloom-yoga": "/demo/bloom-yoga/cover.jpg",
};

export default function Page({ params, searchParams }: PageProps<"/[slug]/admin/empezar">) {
  return (
    <Suspense fallback={<Loading />}>
      <Wizard params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Wizard({ params, searchParams }: Pick<PageProps<"/[slug]/admin/empezar">, "params" | "searchParams">) {
  const { slug } = await params;
  const sp = await searchParams;
  const { biz: cached, supabase, owner, payOwner } = await requireMember(slug);
  if (!owner) return <NoAccess owner />;
  // Siempre fresco: el asistente muestra lo que se acaba de guardar.
  const { data } = await supabase.from("businesses").select("*").eq("id", cached.id).single();
  const biz = { ...cached, ...(data ?? {}) } as Business;
  const wz = biz.brand?.wz ?? {};
  const p = Math.min(STEPS.length, Math.max(1, Number(sp.p) || Math.min(STEPS.length, (wz.s ?? 0) + 1)));
  const err = typeof sp.err === "string" ? sp.err : "";
  const pct = Math.round(((p - 1) / STEPS.length) * 100);
  const nextHref = `/${slug}/admin/empezar?p=${p + 1}`;

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      {betaOn(slug) && hasFeature(biz, "turnero") && (
        <Link href={`/${slug}/admin/carga-rapida`} className="chip !h-9 w-full justify-center text-[13px]">
          ← Volver a Carga rápida (ver todo lo que falta)
        </Link>
      )}
      <div className="card space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow">
            Paso {p} de {STEPS.length} · {STEPS[p - 1].min} min
          </p>
          <form action={leave.bind(null, slug)}>
            <button className="text-[12.5px] text-[var(--soft)] underline-offset-4 hover:underline">Guardar y seguir después</button>
          </form>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full [background:var(--metal)] transition-all" style={{ width: `${Math.max(6, pct)}%` }} />
        </div>
        <ol className="flex gap-1.5 overflow-x-auto text-[11.5px]">
          {STEPS.map((s, i) => (
            <li key={s.t}>
              <Link
                href={`/${slug}/admin/empezar?p=${i + 1}`}
                className={`block whitespace-nowrap rounded-full border px-2.5 py-1 ${i + 1 === p ? "border-[var(--pk)] text-[var(--pk)]" : i + 1 <= (wz.s ?? 0) ? "border-emerald-400/40 text-emerald-300" : "border-[var(--hair)] text-[var(--soft)]"}`}
              >
                {i + 1 <= (wz.s ?? 0) && i + 1 !== p ? "✓ " : ""}
                {s.t}
              </Link>
            </li>
          ))}
        </ol>
      </div>
      {err && <p className="card border-red-400/40 p-3 text-sm text-red-300">{err}</p>}
      {p === 1 && <Rubro slug={slug} biz={biz} supabase={supabase} />}
      {p === 2 && <Datos slug={slug} biz={biz} />}
      {p === 3 && <Marca slug={slug} biz={biz} />}
      {p === 4 && <Equipo slug={slug} biz={biz} supabase={supabase} />}
      {p === 5 && <Precios slug={slug} biz={biz} supabase={supabase} added={sp.ok === "1"} saved={sp.ok === "2"} />}
      {p === 6 && <Horarios slug={slug} biz={biz} supabase={supabase} />}
      {p === 7 && betaOn(slug) && hasFeature(biz, "turnero") && (
        <RulesWizard
          slug={slug}
          ctx={{ name: biz.name, address: biz.contact?.address, days: biz.booking?.days, transfer: !!biz.payments?.transfer, mp: !!(biz.payments?.mp || biz.payments?.mpauto) }}
          start={{ ...(typeof biz.booking?.dep === "number" ? { dep: biz.booking.dep } : {}), ...(biz.booking?.change_hours ? { hours: biz.booking.change_hours } : {}), ...(biz.booking?.self ? { self: !!biz.booking.self.on } : {}) }}
          current={{ policy: biz.booking?.policy ?? "", policies: biz.brand?.studio?.policies ?? "", faq: biz.brand?.studio?.faq ?? [], studio: hasFeature(biz, "studio") }}
        />
      )}
      {p === 7 && <Cobro slug={slug} biz={biz} payOwner={payOwner} />}
      {p === 8 && betaOn(slug) && hasFeature(biz, "academia") && (
        <Link href={`/${slug}/admin/academia-rapida`} className="card flex items-center gap-3 border-[var(--gold-line)] p-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl [background:var(--metal)] text-[20px]">🎓</span>
          <span className="min-w-0 flex-1">
            <b className="block text-[15px]">Armá también tu academia</b>
            <small className="muted block text-[12.5px] leading-snug">Portada, reglas, banner y cursos desde su programa, en minutos.</small>
          </span>
          <span className="text-[var(--pk)]">→</span>
        </Link>
      )}
      {p === 8 && <Listo slug={slug} biz={biz} supabase={supabase} payOwner={payOwner} />}
      {p < STEPS.length && p !== 2 && (
        <p className="text-center text-[13px]">
          <Link href={nextHref} className="text-[var(--soft)] underline-offset-4 hover:underline">
            Saltar este paso por ahora
          </Link>
        </p>
      )}
    </section>
  );
}

type Sb = Awaited<ReturnType<typeof requireMember>>["supabase"];
const field = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";

async function Rubro({ slug, biz, supabase }: { slug: string; biz: Business; supabase: Sb }) {
  const { data: meta } = await supabase.rpc("plan_meta");
  const inc = setupIncluded(biz, meta as Record<string, { setup_inc?: boolean }>);
  const cur = biz.brand?.wz?.rubro ?? "";
  return (
    <form action={stepRubro.bind(null, slug)} className="space-y-4">
      <div className="space-y-1">
        <h1 className="title-grad text-3xl">¿A qué se dedica tu negocio?</h1>
        <p className="muted text-sm">Te cargamos los servicios típicos de tu rubro, con fotos, duración y ficha completa. Después cambiás nombres y precios, y borrás lo que no hagas.</p>
      </div>
      {inc && (
        <Link href={`/${slug}/admin/armado`} className="card flex items-center gap-3 border-[var(--pk)] p-3">
          <span className="text-2xl">🎁</span>
          <span className="min-w-0 flex-1 text-sm">
            <b className="block">Tu plan incluye que te la armemos nosotros</b>
            <span className="muted">Mandanos tu lista, tus fotos y tu logo, y te la entregamos lista.</span>
          </span>
          <span className="text-[var(--pk)]">→</span>
        </Link>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {[...RUBROS.map((r) => ({ v: r.slug, l: r.label, i: ICON[r.slug] ?? "✨" })), { v: "otro", l: "Otro rubro: cargo mis propios servicios", i: "🧩" }].map((r) => (
          <label key={r.v} className="card flex cursor-pointer items-center gap-3 p-3 has-[:checked]:border-[var(--pk)] has-[:checked]:bg-[color-mix(in_srgb,var(--pk)_10%,transparent)]">
            <input type="radio" name="rubro" value={r.v} required defaultChecked={cur === r.v} className="h-5 w-5 accent-[var(--pk)]" />
            <span className="text-2xl">{r.i}</span>
            <span className="text-[14px] font-semibold">{r.l}</span>
          </label>
        ))}
      </div>
      {cur && <p className="muted text-[12.5px]">Si cambiás de rubro, los servicios del anterior se ocultan (no se borran).</p>}
      <Save>Cargar y seguir →</Save>
    </form>
  );
}

/** Paso 2: datos del negocio. Nombre y WhatsApp son obligatorios; lo demás, si lo tiene. */
function Datos({ slug, biz }: { slug: string; biz: Business }) {
  const c = biz.contact ?? {};
  const lab = "block space-y-1 text-sm";
  return (
    <form action={stepDatos.bind(null, slug)} className="space-y-4">
      <div className="space-y-1">
        <h1 className="title-grad text-3xl">Los datos de tu negocio</h1>
        <p className="muted text-sm">Es lo que ven tus clientes para encontrarte y escribirte. Lo marcado con * es obligatorio; lo demás, solo si lo tenés.</p>
      </div>
      <div className="card space-y-3 p-4">
        <label className={lab}>
          <span className="font-semibold">Nombre del negocio *</span>
          <input name="name" required maxLength={60} defaultValue={biz.name} placeholder="Ej: Aura Estética" className={field} />
        </label>
        <label className={lab}>
          <span className="font-semibold">¿Qué hacés? (una línea, opcional)</span>
          <input name="welcome" maxLength={WELCOME_MAX} defaultValue={biz.brand?.welcome ?? ""} placeholder="Ej: Uñas, cejas y pestañas en Palermo. Reservá en 1 minuto." className={field} />
          <small className="muted">Aparece arriba en tu tienda, debajo del nombre.</small>
        </label>
        <label className={lab}>
          <span className="font-semibold">WhatsApp *</span>
          <input name="whatsapp" required inputMode="numeric" maxLength={20} defaultValue={c.whatsapp ?? ""} placeholder="5491122334455" className={field} />
          <small className="muted">Con código de país y de área, sin espacios ni +. Por acá te escriben tus clientes.</small>
        </label>
      </div>
      <div className="card space-y-3 p-4">
        <b className="block">Dónde atendés (opcional)</b>
        <input name="address" maxLength={200} defaultValue={c.address ?? ""} placeholder="Dirección. Ej: Av. Corrientes 1234, CABA" className={field} />
        <input name="maps" maxLength={1000} defaultValue={c.maps ?? ""} placeholder="Link de Google Maps (https://…)" className={field} />
        <small className="muted block">Si atendés a domicilio u online, dejalo vacío.</small>
      </div>
      <div className="card space-y-3 p-4">
        <b className="block">Tus redes (si tenés)</b>
        <div className="grid gap-3 sm:grid-cols-3">
          <input name="instagram" maxLength={60} defaultValue={c.instagram ?? ""} placeholder="Instagram: tuusuario" className={field} />
          <input name="facebook" maxLength={200} defaultValue={c.facebook ?? ""} placeholder="Facebook: usuario o link" className={field} />
          <input name="tiktok" maxLength={60} defaultValue={c.tiktok ?? ""} placeholder="TikTok: tuusuario" className={field} />
        </div>
      </div>
      <div className="card space-y-3 p-4">
        <b className="block">Algo más para contar (opcional)</b>
        <textarea name="about" rows={3} maxLength={600} defaultValue={biz.brand?.studio?.about ?? ""} placeholder="Ej: años de experiencia, estacionamiento, accesibilidad, formas de pago, si atendés con cita previa…" className={field} />
        <small className="muted block">Se muestra en la página «Sobre nosotros» de tu tienda (si tu plan la incluye) y lo podés cambiar cuando quieras desde Marca.</small>
      </div>
      <Save>Guardar y seguir →</Save>
    </form>
  );
}

function Marca({ slug, biz }: { slug: string; biz: Business }) {
  const rubro = biz.brand?.wz?.rubro ?? "";
  const photos = Object.entries(PHOTO_OF)
    .sort(([a], [b]) => (a === rubro ? -1 : b === rubro ? 1 : 0))
    .map(([k, url]) => ({ url, label: RUBROS.find((r) => r.slug === k)?.label ?? k }))
    .filter((x, i, all) => all.findIndex((y) => y.url === x.url) === i);
  const color = /^#[0-9a-fA-F]{6}$/.test(biz.brand?.primary ?? "") ? biz.brand.primary! : "#d4aa55";
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="title-grad text-3xl">Tu logo y tu banner</h1>
        <p className="muted text-sm">¿No tenés logo? Elegí uno de los 6 estilos que armamos con tu nombre. El banner es la foto grande de arriba de tu tienda: elegí una foto y le ponemos tu nombre.</p>
      </div>
      {betaOn(slug) && (
        <BrandWriter
          slug={slug}
          business={biz.id}
          name={biz.name}
          rubro={RUBROS.find((r) => r.slug === rubro)?.label ?? ""}
          current={{ headline: biz.brand?.headline, welcome: biz.brand?.welcome, wkpro: biz.brand?.wkpro, about: biz.brand?.studio?.about, ...biz.brand?.texts }}
        />
      )}
      <BrandMaker businessId={biz.id} name={biz.name} color={color} logo={biz.brand?.logo} cover={biz.brand?.cover} photos={photos} rubro={rubro} action={stepMarca.bind(null, slug)} beta={betaOn(slug)} />
    </div>
  );
}

async function Equipo({ slug, biz, supabase }: { slug: string; biz: Business; supabase: Sb }) {
  await staffFor(supabase, biz);
  const { data } = await supabase.from("staff").select("id,name,active").eq("business_id", biz.id).eq("active", true).order("sort").order("created_at");
  const staff = (data ?? []) as Pick<Staff, "id" | "name" | "active">[];
  const { data: maxRpc } = await supabase.rpc("biz_max_staff", { p_biz: biz.id });
  const max = Number(maxRpc ?? biz.max_staff ?? 1);
  const room = Math.max(0, Math.min(6, max - staff.length));
  return (
    <form action={stepEquipo.bind(null, slug)} className="space-y-4">
      <div className="space-y-1">
        <h1 className="title-grad text-3xl">¿Quiénes atienden?</h1>
        <p className="muted text-sm">Cada persona tiene su propia agenda: dos clientes pueden reservar a la misma hora con personas distintas, pero nunca dos turnos con la misma. Si trabajás solo, poné tu nombre.</p>
      </div>
      <div className="card space-y-2 p-3">
        {staff.map((x, i) => (
          <label key={x.id} className="block space-y-1 text-sm">
            <span className="muted">Persona {i + 1}</span>
            <input type="hidden" name="sid" value={x.id} />
            <input name={`sname_${x.id}`} defaultValue={x.name} maxLength={60} required className={field} />
          </label>
        ))}
        {Array.from({ length: room }, (_, i) => (
          <label key={i} className="block space-y-1 text-sm">
            <span className="muted">Persona {staff.length + i + 1} (opcional)</span>
            <input name={`nname_${i}`} maxLength={60} placeholder="Nombre y apellido" className={field} />
          </label>
        ))}
        <p className="muted text-[12.5px]">
          Tu plan permite {max} {max === 1 ? "profesional" : "profesionales"}. Las personas nuevas atienden con el horario del negocio; después podés darle a cada una sus días y francos en Turnos → Configuración.
        </p>
      </div>
      <p className="rounded-xl border border-[var(--gold-line)] bg-[color-mix(in_srgb,var(--pk)_8%,transparent)] p-2.5 text-[12.5px] leading-snug">
        <b className="block text-[var(--pk)]">Importante: un nombre por persona</b>
        Usá nombre y apellido y no cargues a la misma persona dos veces: el sistema la tomaría como dos agendas y se podrían superponer turnos.
      </p>
      <Save>Guardar y seguir →</Save>
    </form>
  );
}

async function Precios({ slug, biz, supabase, added, saved }: { slug: string; biz: Business; supabase: Sb; added: boolean; saved: boolean }) {
  const [{ data }, { data: st }, lim] = await Promise.all([
    supabase.from("items").select("*").eq("business_id", biz.id).eq("active", true).order("kind", { ascending: false }).order("sort").limit(80),
    supabase.from("staff").select("id,name").eq("business_id", biz.id).eq("active", true).order("sort").order("created_at"),
    maxItemsOf(supabase, biz),
  ]);
  const staff = (st ?? []) as { id: string; name: string }[];
  const items: WzItem[] = ((data ?? []) as Item[]).map((i) => ({
    id: i.id,
    name: i.name,
    kind: i.kind,
    price: Number(i.price) || 0,
    old_price: Number(i.old_price) || 0,
    duration_min: i.duration_min,
    staff: [i.staff_id, ...(i.staff_more ?? [])].filter((x): x is string => !!x),
    // Foto propia = subida a la carpeta de esta tienda (las de la plantilla del rubro son de muestra).
    photos: (i.media ?? []).filter((m) => m.type === "image").slice(0, 2).map((m) => ({ url: m.url, own: m.url.includes(`/media/${biz.id}/`) })),
  }));
  const room = lim == null ? 20 : Math.max(0, lim - items.length);
  return (
    <form action={stepPrecios.bind(null, slug)} className="space-y-4">
      <div className="space-y-1">
        <h1 className="title-grad text-3xl">Tus servicios y precios</h1>
        <p className="muted text-sm">Esto es lo que tus clientes van a ver y reservar en tu tienda. Tocá 📷 para subir la foto de cada uno: para publicar alcanza con 5 servicios o productos con foto, y el resto lo completás después.</p>
      </div>
      {room > 0 && photoOn(biz.slug) && (
        <div className="space-y-1">
          <PricePhoto business={biz.id} maxPhotos={biz.max_photos} rubro={biz.brand?.wz?.rubro ?? ""} />
          <p className="muted text-center text-[12px]">¿Tenés tu lista de precios en una foto? La leemos y te cargamos los servicios para que solo los revises.</p>
        </div>
      )}
      <div className="card space-y-1.5 border-[var(--gold-line)] p-3.5 text-[13px]">
        <b className="block text-[14px]">¿Para qué sirve este paso?</b>
        <p className="text-[var(--soft)]">Cada tarjeta es un servicio o producto distinto de tu tienda. Revisá una por una:</p>
        <ul className="list-disc space-y-0.5 pl-5 text-[var(--soft)]">
          <li><b className="text-[var(--ink)]">Servicio</b>: el cliente elige día y horario y reserva un turno. <b className="text-[var(--ink)]">Producto</b>: se compra sin turno.</li>
          <li>Poné el precio y cuánto dura. El precio anterior es opcional: se muestra tachado para que vean que ahorran.</li>
          <li>Si tenés equipo, marcá quién lo hace.</li>
          <li>«Ocultar» lo saca de la tienda sin borrarlo. «Eliminar» lo borra del todo.</li>
        </ul>
      </div>
      {added && <p className="card border-emerald-400/40 p-3 text-sm text-emerald-200">✅ Listo, sumamos los servicios de tu lista. Revisalos y tocá «Guardar y seguir».</p>}
      {saved && <p className="card border-emerald-400/40 p-3 text-sm text-emerald-200">✅ Guardado.</p>}
      <p className="card p-3 text-[13px]">
        {lim == null ? (
          <>Tenés <b className="brand">{items.length}</b> visibles. Tu plan no tiene límite.</>
        ) : (
          <>
            Tenés <b className="brand">{items.length} de {lim}</b> servicios y productos visibles que permite tu plan. Lo que ocultás no cuenta.
          </>
        )}
      </p>
      {items.length > 0 ? (
        <div className="space-y-3">
          {items.map((i, n) => (
            <PriceRow key={i.id} p={i.id} n={n + 1} item={i} staff={staff} bizId={biz.id} />
          ))}
        </div>
      ) : (
        <p className="card p-3 text-sm">Todavía no tenés servicios. Sumalos abajo o pegá tu lista.</p>
      )}
      <NewRows staff={staff} room={room} start={items.length} bizId={biz.id} />
      <details className="card space-y-2 p-3" open={items.length === 0}>
        <summary className="cursor-pointer text-[14px] font-semibold">📋 Pegar mi lista de precios (como la tengo en WhatsApp)</summary>
        <p className="muted text-[12.5px]">Uno por renglón, con el precio. Si ponés la duración («45 min», «1 h 30») también la tomamos. Un renglón sin precio, como «Uñas:», es una categoría.</p>
        <select name="list_kind" defaultValue="service" className={`${field} !w-auto text-sm`}>
          <option value="service">Son servicios (con turno)</option>
          <option value="product">Son productos (se compran)</option>
        </select>
        <textarea name="list" rows={6} placeholder={"Uñas:\nEsmaltado semipermanente 12500 60 min\nKapping 15000\nCejas:\nPerfilado 8000 30 min"} className={field} />
      </details>
      <Save>Guardar y seguir →</Save>
    </form>
  );
}

async function Horarios({ slug, biz, supabase }: { slug: string; biz: Business; supabase: Sb }) {
  const days = biz.booking?.days ?? {};
  const has = Object.values(days).some((d) => d?.on);
  const { data: st } = await supabase.from("staff").select("id,name,hours").eq("business_id", biz.id).eq("active", true).order("sort").order("created_at");
  const staff = (st ?? []) as Pick<Staff, "id" | "name" | "hours">[];
  // Usa el horario del negocio quien no tiene uno propio distinto.
  const same = (h: Staff["hours"]) => {
    const d = (h as { days?: Record<string, DaySchedule> } | null)?.days;
    return !d || !Object.values(d).some((x) => x?.on) || JSON.stringify(d) === JSON.stringify(days);
  };
  return (
    <form action={stepHorarios.bind(null, slug)} className="space-y-4">
      <div className="space-y-1">
        <h1 className="title-grad text-3xl">¿Cuándo atendés?</h1>
        <p className="muted text-sm">Elegí con un toque. Después podés marcar feriados, vacaciones y horarios distintos por profesional en Turnos.</p>
      </div>
      <div className="grid gap-2">
        {HOURS_PRESETS.map((h, i) => (
          <label key={h.key} className="card flex cursor-pointer items-center gap-3 p-3 has-[:checked]:border-[var(--pk)] has-[:checked]:bg-[color-mix(in_srgb,var(--pk)_10%,transparent)]">
            <input type="radio" name="preset" value={h.key} defaultChecked={!has && i === 0} className="h-5 w-5 accent-[var(--pk)]" />
            <span className="text-[14px] font-semibold">🕘 {h.label}</span>
          </label>
        ))}
        <details className="card p-3 has-[:checked]:border-[var(--pk)]" open={has}>
          <summary className="flex cursor-pointer items-center gap-3 text-[14px] font-semibold">
            <input type="radio" name="preset" value="custom" defaultChecked={has} className="h-5 w-5 accent-[var(--pk)]" /> ✏️ Personalizado (día por día)
          </summary>
          <div className="mt-3 space-y-2">
            {DAY_KEYS.map((k) => {
              const d = days[k] ?? { on: false, from: "09:00", to: "18:00" };
              return (
                <div key={k} className="grid grid-cols-[6.5rem_1fr_1fr] items-center gap-2 text-sm">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" name={`on${k}`} defaultChecked={d.on} className="h-4 w-4" /> {DAY_LABEL[k]}
                  </label>
                  <input type="time" name={`from${k}`} defaultValue={d.from} className={field} />
                  <input type="time" name={`to${k}`} defaultValue={d.to} className={field} />
                </div>
              );
            })}
            <p className="muted text-[12px]">Para usar estos horarios, dejá marcado «Personalizado».</p>
          </div>
        </details>
      </div>
      {staff.length > 1 && (
        <div className="card space-y-2 p-3 text-sm">
          <b className="block">¿Quiénes atienden en este horario?</b>
          <span className="muted block text-[12.5px]">A quien desmarques le queda su horario propio (se cambia en Turnos → Configuración).</span>
          <div className="flex flex-wrap gap-1.5">
            {staff.map((x) => (
              <label key={x.id} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--hair)] px-2.5 py-1.5 text-[12.5px] has-[:checked]:border-[var(--pk)] has-[:checked]:text-[var(--pk)]">
                <input type="checkbox" name={`use_${x.id}`} defaultChecked={same(x.hours)} className="h-4 w-4 accent-[var(--pk)]" />
                {x.name}
              </label>
            ))}
          </div>
        </div>
      )}
      <label className="card block space-y-1 p-3 text-sm">
        <b className="block">Seña para reservar (%)</b>
        <span className="muted block text-[12.5px]">Lo que el cliente paga para guardar el turno. 30% es lo más usado. 0 = paga el total.</span>
        <input name="dep" type="number" min={0} max={100} defaultValue={biz.booking?.dep ?? 30} className={`${field} max-w-32`} />
      </label>
      <Save>Guardar y seguir →</Save>
    </form>
  );
}

function Cobro({ slug, biz, payOwner }: { slug: string; biz: Business; payOwner: boolean }) {
  const p = biz.payments ?? {};
  const ready = Boolean(p.alias || p.cbu || p.cvu || p.mpauto || p.mplink);
  if (!payOwner)
    return (
      <form action={stepCobro.bind(null, slug)} className="space-y-4">
        <h1 className="title-grad text-3xl">Cómo te pagan</h1>
        <p className="card p-3 text-sm">🔒 Este paso lo hace solo el dueño de la tienda. Multi Mats no ve ni toca sus datos de cobro. Estado: {ready ? "✅ configurado" : "○ falta cargarlo"}.</p>
        <Save>Seguir →</Save>
      </form>
    );
  return (
    <form action={stepCobro.bind(null, slug)} className="space-y-4">
      <div className="space-y-1">
        <h1 className="title-grad text-3xl">¿Cómo te pagan la seña?</h1>
        <p className="muted text-sm">Con tu alias, el cliente transfiere y te manda el comprobante. Estos datos son solo tuyos: ni Multi Mats los ve.</p>
      </div>
      <div className="card grid gap-3 p-3 sm:grid-cols-2">
        <label className="block space-y-1 text-sm">
          <span className="muted">Alias</span>
          <input name="alias" defaultValue={p.alias ?? ""} maxLength={40} placeholder="mi.negocio.mp" className={field} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="muted">Titular de la cuenta</span>
          <input name="titular" defaultValue={p.titular ?? ""} maxLength={80} className={field} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="muted">Banco o billetera</span>
          <input name="banco" defaultValue={p.banco ?? ""} maxLength={80} placeholder="Mercado Pago, Galicia…" className={field} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="muted">CBU o CVU (opcional, 22 números)</span>
          <input name="cbu" defaultValue={p.cbu ?? ""} inputMode="numeric" maxLength={22} className={field} />
        </label>
      </div>
      <Link href={`/${slug}/admin/cobros`} className="card flex items-center gap-3 p-3 text-sm">
        <span className="text-2xl">⚡</span>
        <span className="min-w-0 flex-1">
          <b className="block">¿Preferís Mercado Pago automático?</b>
          <span className="muted">El cliente paga con tarjeta y el turno se confirma solo. Se conecta en Cómo te pagan.</span>
        </span>
        <span className="text-[var(--pk)]">→</span>
      </Link>
      <Save>Guardar y seguir →</Save>
    </form>
  );
}

/** Revisión final: lo que le haría perder reservas o clientes, con el link para arreglarlo. */
async function checks(slug: string, biz: Business, supabase: Sb, payOwner: boolean) {
  const [{ data: its }, { data: st }] = await Promise.all([
    supabase.from("items").select("id,name,kind,price,staff_id,staff_more,media").eq("business_id", biz.id).eq("active", true),
    supabase.from("staff").select("id,name,hours").eq("business_id", biz.id).eq("active", true),
  ]);
  const items = (its ?? []) as Pick<Item, "id" | "name" | "kind" | "price" | "staff_id" | "staff_more" | "media">[];
  const staff = (st ?? []) as Pick<Staff, "id" | "name" | "hours">[];
  const out: { t: string; href: string; fix: string }[] = [];
  const w = (n: number) => `/${slug}/admin/empezar?p=${n}`;
  const services = items.filter((i) => i.kind === "service");
  if (!items.length) out.push({ t: "No tenés servicios ni productos visibles: tus clientes no van a tener qué reservar.", href: w(5), fix: "Cargar servicios" });
  const free = items.filter((i) => !(Number(i.price) > 0));
  // Fotos (pedido Maty): se cuentan solo los que de verdad no tienen ninguna foto.
  const noPic = items.filter((i) => !(i.media ?? []).some((m) => m.type === "image" && m.url));
  if (noPic.length) out.push({ t: `${noPic.length === 1 ? `«${noPic[0].name}» no tiene` : `${noPic.length} servicios o productos no tienen`} foto.`, href: w(5), fix: "Subir fotos" });
  if (free.length) out.push({ t: `${free.length === 1 ? `«${free[0].name}» está` : `${free.length} servicios están`} sin precio ($0).`, href: w(5), fix: "Poner precios" });
  if (!(biz.contact?.whatsapp ?? "").replace(/\D/g, "")) out.push({ t: "Falta tu WhatsApp: tus clientes no tienen cómo escribirte.", href: w(2), fix: "Cargarlo" });
  const p = biz.payments ?? {};
  const canPay = (p.transfer && Boolean(p.alias || p.cbu || p.cvu)) || p.mp;
  if (!canPay)
    out.push({
      t: payOwner ? "Todavía no cargaste cómo te pagan: sin eso tus clientes no pueden confirmar la reserva." : "La tienda todavía no tiene cómo cobrar (lo carga solo el dueño).",
      href: payOwner ? w(7) : `/${slug}/admin/cobros`,
      fix: payOwner ? "Cargar cobro" : "Ver estado",
    });
  const ids = new Set(staff.map((x) => x.id));
  const noDays = staff.filter((x) => {
    const d = (x.hours as { days?: Record<string, DaySchedule> } | null)?.days;
    return d && typeof d === "object" && !Object.values(d).some((y) => y?.on);
  });
  if (noDays.length) out.push({ t: `${noDays.map((x) => x.name).join(", ")} no tiene días de atención: sus servicios no muestran horarios.`, href: `/${slug}/admin/agenda?s=config`, fix: "Poner horarios" });
  if (!Object.values(biz.booking?.days ?? {}).some((d) => d?.on)) out.push({ t: "No elegiste días de atención.", href: w(6), fix: "Elegir horarios" });
  const orphan = services.filter((i) => ![i.staff_id, ...(i.staff_more ?? [])].some((x) => x && ids.has(x)));
  if (orphan.length && staff.length > 1)
    out.push({ t: `${orphan.length === 1 ? `«${orphan[0].name}» no tiene` : `${orphan.length} servicios no tienen`} quién lo haga: se reserva con la agenda general.`, href: w(5), fix: "Asignar" });
  if (biz.booking?.paused) out.push({ t: "Tu turnero está pausado: nadie puede reservar online.", href: `/${slug}/admin/agenda`, fix: "Encenderlo" });
  return out;
}

async function Listo({ slug, biz, supabase, payOwner }: { slug: string; biz: Business; supabase: Sb; payOwner: boolean }) {
  const issues = await checks(slug, biz, supabase, payOwner);
  const guide = guideFor(biz);
  // Para terminar: al menos 5 servicios o productos con foto (o todos, si tiene menos de 5).
  const { data: pics } = await supabase.from("items").select("media").eq("business_id", biz.id).eq("active", true);
  const total = (pics ?? []).length;
  const withPic = (pics ?? []).filter((i) => ((i.media ?? []) as { type: string; url: string }[]).some((m) => m.type === "image" && m.url)).length;
  const needPics = Math.min(5, total);
  const picsOk = withPic >= needPics;
  return (
    <div className="space-y-4">
      <div className="space-y-1 text-center">
        <h1 className="title-grad text-3xl">{issues.length ? "¡Ya casi! Revisá esto antes de compartir" : "¡Tu tienda está lista! 🎉"}</h1>
        <p className="muted text-sm">{issues.length ? "Así evitás perder reservas o que un cliente reserve algo que no podés atender." : "Revisamos todo: tus clientes ya pueden reservar. Compartila y recibí tu primera reserva."}</p>
      </div>
      {issues.length > 0 && (
        <ul className="card divide-y divide-[var(--hair)] border-amber-400/40 p-0">
          {issues.map((x) => (
            <li key={x.t} className="flex items-center gap-3 p-3 text-[13px]">
              <span className="text-lg">⚠️</span>
              <span className="min-w-0 flex-1">{x.t}</span>
              <Link href={x.href} className="chip !h-9 shrink-0 !px-3 text-[12px] text-[var(--pk)]">
                {x.fix}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mx-auto w-[260px] overflow-hidden rounded-[2.2rem] border-[6px] border-[#2a2620] bg-black shadow-2xl">
        <div className="relative h-[520px] w-full overflow-hidden">
          <iframe src={`/${slug}`} title={biz.name} className="absolute left-0 top-0 h-[780px] w-[390px] origin-top-left scale-[.6667] border-0" loading="lazy" />
        </div>
      </div>
      <div className="card space-y-3 p-4">
        <div className="space-y-1">
          <b className="block">Para seguir mejorando (cuando quieras)</b>
          <p className="muted text-[12.5px]">Tu tienda ya puede recibir reservas. Esto es lo que más ayuda a vender después. Queda guardado en tu panel, en «Seguí mejorando tu tienda», y se actualiza solo con tu plan.</p>
        </div>
        <ul className="space-y-2">
          {guide.slice(0, 5).map((x) => (
            <li key={x.t} className="flex items-start gap-2.5 text-[13px]">
              <span className="text-[17px] leading-none">{x.icon}</span>
              <span className="min-w-0">
                <b className="block">{x.t}</b>
                <span className="muted text-[12.5px] leading-snug">{x.d}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="muted text-[12.5px]">Y hay muchas funciones más en tu panel, en «Más». Para compartir tu link y tu QR, entrá a «Compartir mi tienda».</p>
      </div>
      {picsOk ? (
        <form action={finish.bind(null, slug)}>
          {total > withPic && <p className="muted mb-2 text-center text-[12.5px]">Podés seguir sumando fotos después, desde Servicios.</p>}
          <Save>Ir a mi panel</Save>
        </form>
      ) : (
        <div className="card space-y-2 border-amber-400/50 p-4 text-center text-sm">
          <b className="block">📷 Falta poco: subí fotos a {needPics - withPic} {needPics - withPic === 1 ? "servicio más" : "servicios más"}</b>
          <p className="muted text-[12.5px]">
            Para publicar necesitás al menos {needPics} {needPics === 1 ? "servicio o producto" : "servicios o productos"} con foto (tenés {withPic}). Los demás los podés completar después.
          </p>
          <Link href={`/${slug}/admin/empezar?p=5`} className="btn btn-primary !min-h-11">
            Subir fotos
          </Link>
        </div>
      )}
    </div>
  );
}
