import Link from "next/link";
import { headers } from "next/headers";
import { Suspense } from "react";
import Loading from "@/app/[slug]/admin/loading";
import { BrandMaker } from "@/components/brand-maker";
import { CopyButton } from "@/components/copy-button";
import { NoAccess, Save } from "@/components/form";
import { QrCode } from "@/components/qr";
import { requireMember } from "@/lib/admin";
import { RUBROS } from "@/lib/rubros";
import { DAY_KEYS, DAY_LABEL, HOURS_PRESETS, setupIncluded } from "@/lib/setup";
import type { Business, Item } from "@/types/db";
import { finish, leave, stepCobro, stepHorarios, stepMarca, stepPrecios, stepRubro } from "./actions";

export const metadata = { title: "Armá tu tienda" };

const STEPS = [
  { t: "Tu rubro", min: 1 },
  { t: "Tu nombre y tu logo", min: 3 },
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
  const p = Math.min(6, Math.max(1, Number(sp.p) || Math.min(6, (wz.s ?? 0) + 1)));
  const err = typeof sp.err === "string" ? sp.err : "";
  const pct = Math.round(((p - 1) / STEPS.length) * 100);
  const nextHref = `/${slug}/admin/empezar?p=${p + 1}`;

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <div className="card space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow">
            Paso {p} de {STEPS.length} · {STEPS[p - 1].min} min
          </p>
          <form action={leave.bind(null, slug)}>
            <button className="text-[12.5px] text-[var(--soft)] underline-offset-4 hover:underline">Salir y seguir después</button>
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
      {p === 2 && <Marca slug={slug} biz={biz} />}
      {p === 3 && <Precios slug={slug} biz={biz} supabase={supabase} added={sp.ok === "1"} />}
      {p === 4 && <Horarios slug={slug} biz={biz} />}
      {p === 5 && <Cobro slug={slug} biz={biz} payOwner={payOwner} />}
      {p === 6 && <Listo slug={slug} biz={biz} />}
      {p < 6 && (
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
        <h1 className="title-grad text-3xl">Tu nombre y tu logo</h1>
        <p className="muted text-sm">¿No tenés logo? Elegí uno de los 6 estilos que armamos con tu nombre. El banner es la foto grande de arriba de tu tienda: elegí una foto y le ponemos tu nombre.</p>
      </div>
      <BrandMaker businessId={biz.id} name={biz.name} color={color} logo={biz.brand?.logo} cover={biz.brand?.cover} photos={photos} action={stepMarca.bind(null, slug)} />
    </div>
  );
}

async function Precios({ slug, biz, supabase, added }: { slug: string; biz: Business; supabase: Sb; added: boolean }) {
  const { data } = await supabase.from("items").select("id,name,kind,price,duration_min,category").eq("business_id", biz.id).eq("active", true).order("kind", { ascending: false }).order("sort").limit(60);
  const items = (data ?? []) as Pick<Item, "id" | "name" | "kind" | "price" | "duration_min" | "category">[];
  return (
    <form action={stepPrecios.bind(null, slug)} className="space-y-4">
      <div className="space-y-1">
        <h1 className="title-grad text-3xl">Tus precios</h1>
        <p className="muted text-sm">Todos tus servicios en una pantalla. Cambiá el nombre, el precio y cuánto dura. Tildá «Ocultar» en lo que no hacés.</p>
      </div>
      {added && <p className="card border-emerald-400/40 p-3 text-sm text-emerald-200">✅ Listo, sumamos los servicios de tu lista. Revisalos y tocá «Guardar y seguir».</p>}
      {items.length > 0 ? (
        <div className="card divide-y divide-[var(--hair)] p-1">
          {items.map((i) => (
            <div key={i.id} className="grid grid-cols-[1fr_6.5rem] gap-2 p-2.5 sm:grid-cols-[1fr_7rem_5.5rem_auto] sm:items-center">
              <input type="hidden" name="id" value={i.id} />
              <input name={`name_${i.id}`} defaultValue={i.name} maxLength={80} aria-label="Nombre" className={`${field} col-span-2 sm:col-span-1`} />
              <label className="relative">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--soft)]">$</span>
                <input name={`price_${i.id}`} defaultValue={Number(i.price) || ""} inputMode="numeric" aria-label="Precio" className={`${field} pl-6`} />
              </label>
              {i.kind === "service" ? (
                <label className="relative">
                  <input name={`dur_${i.id}`} type="number" min={5} max={600} step={5} defaultValue={i.duration_min ?? 60} aria-label="Minutos" className={`${field} pr-9`} />
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[12px] text-[var(--soft)]">min</span>
                </label>
              ) : (
                <span className="muted self-center text-[12px]">Producto</span>
              )}
              <label className="col-span-2 flex items-center gap-2 text-[12.5px] text-[var(--soft)] sm:col-span-1">
                <input type="checkbox" name={`hide_${i.id}`} className="h-4 w-4 accent-[var(--pk)]" /> Ocultar
              </label>
            </div>
          ))}
        </div>
      ) : (
        <p className="card p-3 text-sm">Todavía no tenés servicios. Pegá tu lista abajo y se crean solos.</p>
      )}
      <details className="card space-y-2 p-3" open={items.length === 0}>
        <summary className="cursor-pointer text-[14px] font-semibold">📋 Pegar mi lista de precios (como la tengo en WhatsApp)</summary>
        <p className="muted text-[12.5px]">Un servicio por renglón, con el precio. Si ponés la duración («45 min», «1 h 30») también la tomamos. Un renglón sin precio, como «Uñas:», es una categoría.</p>
        <textarea name="list" rows={6} placeholder={"Uñas:\nEsmaltado semipermanente 12500 60 min\nKapping 15000\nCejas:\nPerfilado 8000 30 min"} className={field} />
      </details>
      <Save>Guardar y seguir →</Save>
    </form>
  );
}

function Horarios({ slug, biz }: { slug: string; biz: Business }) {
  const days = biz.booking?.days ?? {};
  const has = Object.values(days).some((d) => d?.on);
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

async function Listo({ slug, biz }: { slug: string; biz: Business }) {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "mats-multi.multimats.workers.dev";
  const url = `${host.startsWith("localhost") ? "http" : "https"}://${host}/${slug}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(`¡Hola! 💖 Ya podés reservar tu turno en ${biz.name} desde el celular, cuando quieras:\n${url}`)}`;
  return (
    <div className="space-y-4">
      <div className="space-y-1 text-center">
        <h1 className="title-grad text-3xl">¡Tu tienda está lista! 🎉</h1>
        <p className="muted text-sm">Así la ven tus clientes. Compartila y recibí tu primera reserva.</p>
      </div>
      <div className="mx-auto w-[260px] overflow-hidden rounded-[2.2rem] border-[6px] border-[#2a2620] bg-black shadow-2xl">
        <div className="relative h-[520px] w-full overflow-hidden">
          <iframe src={`/${slug}`} title={biz.name} className="absolute left-0 top-0 h-[780px] w-[390px] origin-top-left scale-[.6667] border-0" loading="lazy" />
        </div>
      </div>
      <div className="card space-y-3 p-4">
        <b className="block">Tu link</b>
        <span className="block break-all text-[13px] text-[var(--soft)]">{url}</span>
        <div className="grid grid-cols-2 gap-2">
          <CopyButton value={url} />
          <a href={wa} target="_blank" rel="noreferrer" className="btn !min-h-11 !bg-[#25d366] !text-[#06240f] ![background-image:none]">
            WhatsApp
          </a>
        </div>
        <div className="mx-auto w-40 rounded-xl bg-white p-2">
          <QrCode value={url} className="block h-auto w-full" />
        </div>
        <Link href={`/${slug}/admin/compartir`} className="block text-center text-[13px] text-[var(--pk)]">
          Descargar el QR para imprimir y textos para Instagram →
        </Link>
      </div>
      <form action={finish.bind(null, slug)}>
        <Save>Ir a mi panel</Save>
      </form>
    </div>
  );
}
