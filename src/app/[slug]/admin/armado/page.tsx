import { ColorPick } from "@/components/color-pick";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import Loading from "@/app/[slug]/admin/loading";
import { NoAccess, Save } from "@/components/form";
import { ImageUpload } from "@/components/image-upload";
import { MatsWa } from "@/components/mats-wa";
import { PhotoBag } from "@/components/photo-bag";
import { requireMember, txt } from "@/lib/admin";
import { RUBROS } from "@/lib/rubros";
import { formatPrice } from "@/lib/format";
import { HOURS_PRESETS, REQ_STATUS, SETUP_EXTRAS, setupIncluded, setupTotal, type SetupCfg, type SetupRequest } from "@/lib/setup";

export const metadata = { title: "Que te armen la tienda" };

export default function Page({ params, searchParams }: PageProps<"/[slug]/admin/armado">) {
  return (
    <Suspense fallback={<Loading />}>
      <Armado params={params} searchParams={searchParams} />
    </Suspense>
  );
}

/** Guarda el pedido de armado (o lo corrige mientras está «Pedido»). Nunca pide datos de cobro. */
async function save(slug: string, id: string | null, form: FormData) {
  "use server";
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) redirect(`/${slug}/admin?oops=NO_AUTORIZADO`);
  const [{ data: meta }, { data: cfgRaw }] = await Promise.all([supabase.rpc("plan_meta"), supabase.rpc("setup_info")]);
  const cfg = (cfgRaw ?? {}) as SetupCfg;
  const inc = setupIncluded(biz, meta as Record<string, { setup_inc?: boolean }>);
  if (!inc && !(Number(cfg.price) > 0)) redirect(`/${slug}/admin/armado`);
  const extras = SETUP_EXTRAS.filter((e) => Number(cfg[e.key]) > 0 && form.get(`x_${e.key}`) === "on").map((e) => e.key);
  if ((cfg.terms || cfg.inc || cfg.client) && form.get("terms_ok") !== "on") redirect(`/${slug}/admin/armado?err=${encodeURIComponent("Leé y aceptá las condiciones del armado para enviar el pedido.")}`);
  const https = (u: string) => /^https:\/\//.test(u) && u.includes(`/media/${biz.id}/`);
  const data: SetupRequest["data"] = {
    rubro: txt(form, "rubro", 40),
    list: txt(form, "list", 8000),
    hours: txt(form, "hours", 20),
    hours_txt: txt(form, "hours_txt", 300),
    color: /^#[0-9a-fA-F]{6}$/.test(txt(form, "color", 7)) ? txt(form, "color", 7) : "",
    logo: https(txt(form, "logo", 1000)) ? txt(form, "logo", 1000) : "",
    cover: https(txt(form, "cover", 1000)) ? txt(form, "cover", 1000) : "",
    photos: form.getAll("photo").map(String).filter(https).slice(0, 20),
    instagram: txt(form, "instagram", 120),
    notes: txt(form, "notes", 1500),
    extras,
    inc,
    total: setupTotal(cfg, inc, extras),
    terms_ok: true,
  };
  if (!data.list && !data.photos?.length && !data.notes) redirect(`/${slug}/admin/armado?err=${encodeURIComponent("Pegá tu lista de servicios con precios (o contanos qué hacés en «Comentarios»).")}`);
  const { error } = id
    ? await supabase.from("setup_requests").update({ data, updated_at: new Date().toISOString() }).eq("id", id).eq("business_id", biz.id)
    : await supabase.from("setup_requests").insert({ business_id: biz.id, data, status: "pedido" });
  if (error) redirect(`/${slug}/admin/armado?err=${encodeURIComponent(error.message.slice(0, 140))}`);
  redirect(`/${slug}/admin/armado?ok=1`);
}

async function Armado({ params, searchParams }: Pick<PageProps<"/[slug]/admin/armado">, "params" | "searchParams">) {
  const { slug } = await params;
  const sp = await searchParams;
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) return <NoAccess owner />;
  const [{ data: meta }, { data: reqRow }, { data: cfgRaw }] = await Promise.all([
    supabase.rpc("plan_meta"),
    supabase.from("setup_requests").select("*").eq("business_id", biz.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.rpc("setup_info"),
  ]);
  const cfg = (cfgRaw ?? {}) as SetupCfg;
  const price = Number(cfg.price) || 0;
  const offer = SETUP_EXTRAS.filter((e) => Number(cfg[e.key]) > 0);
  const req = reqRow as SetupRequest | null;
  const inc = setupIncluded(biz, meta as Record<string, { setup_inc?: boolean }>);
  const d = req?.data ?? {};
  const field = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";

  // Sin armado en el plan y sin precio cargado por Mats: se consulta por WhatsApp (como antes).
  if (!inc && !req && price <= 0)
    return (
      <section className="mx-auto max-w-2xl space-y-4">
        <h1 className="title-grad text-3xl">¿Querés que te armemos la tienda?</h1>
        <p className="card p-4 text-sm leading-relaxed">
          La configuración completa (servicios, fotos, logo, banner y horarios cargados por nosotros) viene incluida en los planes más completos. En tu plan podés armarla vos en 30 minutos con el asistente, o pedirnos el armado aparte.
        </p>
        <Link href={`/${slug}/admin/empezar`} className="btn btn-primary !min-h-12">
          🚀 Armarla yo con el asistente
        </Link>
        <MatsWa outline label="Consultar el armado por WhatsApp" text={`¡Hola Multi Mats! Soy de ${biz.name} (/${slug}). Quiero que me armen la tienda. ¿Cómo es?`} className="w-full" />
      </section>
    );

  const locked = req && req.status !== "pedido";
  const st = req ? REQ_STATUS[req.status] : null;
  const steps: SetupRequest["status"][] = ["pedido", "armado", "revisar", "entregado"];

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <div className="space-y-1">
        <p className="eyebrow">{inc ? "Configuración incluida" : "Armado de tienda"}</p>
        <h1 className="title-grad text-3xl">Te armamos la tienda</h1>
        <p className="muted text-sm">Mandanos todo en este formulario, sin WhatsApp de por medio. Nosotros cargamos servicios, fotos, logo, banner y horarios. Lo único que queda para vos son tus datos de cobro: esos no los vemos.</p>
      </div>
      <div className="card space-y-2 p-4 text-sm">
        <div className="flex items-center justify-between gap-3">
          <b>Armado completo de la tienda</b>
          <b className={inc ? "text-emerald-300" : "brand"}>{inc ? "Incluido en tu plan" : `${formatPrice(price, "ARS")} · pago único`}</b>
        </div>
        {!inc && <p className="muted text-[12.5px]">Cuando mandes el pedido te escribimos por WhatsApp para coordinar el pago y arrancamos.</p>}
        {(cfg.inc || cfg.client || cfg.terms) && (
          <details className="group rounded-xl border border-[var(--hair)] [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 font-semibold">
              Qué incluye y condiciones
              <span className="text-[18px] font-light leading-none text-[var(--pk)] transition-transform group-open:rotate-45">+</span>
            </summary>
            <div className="space-y-3 px-3 pb-3 text-[13px] leading-relaxed">
              {cfg.inc && (
                <div>
                  <p className="eyebrow !text-[9.5px]">Qué incluye</p>
                  <p className="whitespace-pre-line">{cfg.inc}</p>
                </div>
              )}
              {cfg.client && (
                <div>
                  <p className="eyebrow !text-[9.5px]">Qué nos mandás vos</p>
                  <p className="whitespace-pre-line">{cfg.client}</p>
                </div>
              )}
              {cfg.terms && (
                <div>
                  <p className="eyebrow !text-[9.5px]">Condiciones</p>
                  <p className="whitespace-pre-line">{cfg.terms}</p>
                </div>
              )}
            </div>
          </details>
        )}
        {req?.data.total ? <p className="text-[12.5px]">Total de tu pedido: <b>{formatPrice(req.data.total, "ARS")}</b></p> : null}
      </div>
      {sp.ok === "1" && <p className="card border-emerald-400/40 p-3 text-sm text-emerald-200">✅ ¡Recibimos tu pedido! Te avisamos por WhatsApp cuando tu tienda esté lista. Mientras esté en «Pedido» lo podés corregir.</p>}
      {typeof sp.err === "string" && <p className="card border-red-400/40 p-3 text-sm text-red-300">{sp.err}</p>}
      {req && st && (
        <div className="card space-y-2 p-4">
          <b className="block">
            Estado: <span className={st.tone}>{st.label}</span>
          </b>
          <ol className="grid grid-cols-4 gap-1 text-center text-[11.5px]">
            {steps.map((s, i) => (
              <li key={s} className={`rounded-lg border px-1 py-1.5 ${i <= steps.indexOf(req.status) ? "border-[var(--pk)] text-[var(--pk)]" : "border-[var(--hair)] text-[var(--soft)]"}`}>
                {REQ_STATUS[s].label}
              </li>
            ))}
          </ol>
          {req.status === "entregado" && (
            <Link href={`/${slug}/admin/cobros`} className="btn btn-primary !min-h-11">
              💳 Último paso: cargar cómo te pagan
            </Link>
          )}
        </div>
      )}
      {locked ? (
        <p className="muted text-center text-[13px]">Tu pedido ya está en manos del equipo. Si querés sumar algo, escribinos por WhatsApp.</p>
      ) : (
        <form action={save.bind(null, slug, req?.id ?? null)} className="space-y-4">
          <div className="card space-y-3 p-4">
            <b className="block">1. Tu rubro</b>
            <select name="rubro" defaultValue={d.rubro ?? ""} className={field}>
              <option value="">Elegí…</option>
              {RUBROS.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.label}
                </option>
              ))}
              <option value="otro">Otro</option>
            </select>
          </div>
          <div className="card space-y-3 p-4">
            <b className="block">2. Tus servicios y precios</b>
            <p className="muted text-[12.5px]">Pegá tu lista tal como la tenés (WhatsApp, Instagram, una nota). Un servicio por renglón con su precio; si sabés cuánto dura, también.</p>
            <textarea name="list" rows={8} defaultValue={d.list ?? ""} placeholder={"Uñas:\nEsmaltado semipermanente $12.500 60 min\nKapping $15.000\nCejas:\nPerfilado $8.000 30 min"} className={field} />
          </div>
          <div className="card space-y-3 p-4">
            <b className="block">3. Tu logo y tus fotos</b>
            <div className="grid gap-3 sm:grid-cols-2">
              <ImageUpload label="Tu logo (si tenés)" name="logo" businessId={biz.id} folder="pedido" defaultValue={d.logo} max={900} wide />
              <ImageUpload label="Una foto para el banner" name="cover" businessId={biz.id} folder="pedido" defaultValue={d.cover} max={2200} wide />
            </div>
            <span className="muted block text-sm">Fotos de tus trabajos o del local (hasta 20)</span>
            <PhotoBag businessId={biz.id} folder="pedido" name="photo" defaultValue={d.photos ?? []} />
          </div>
          <div className="card space-y-3 p-4">
            <b className="block">4. Horarios y colores</b>
            <select name="hours" defaultValue={d.hours ?? ""} className={field}>
              <option value="">Elegí tus horarios…</option>
              {HOURS_PRESETS.map((h) => (
                <option key={h.key} value={h.key}>
                  {h.label}
                </option>
              ))}
              <option value="custom">Otros (te cuento abajo)</option>
            </select>
            <input name="hours_txt" defaultValue={d.hours_txt ?? ""} maxLength={300} placeholder="Ej: lunes a viernes 9 a 13 y 16 a 20, sábados 9 a 13" className={field} />
            <ColorPick name="color" defaultValue={d.color || biz.brand?.primary || "#d4aa55"} title="Tu color de marca" />
          </div>
          <div className="card space-y-3 p-4">
            <b className="block">5. Para conocerte</b>
            <input name="instagram" defaultValue={d.instagram ?? ""} maxLength={120} placeholder="Tu Instagram (ej: @minegocio)" className={field} />
            <textarea name="notes" rows={4} defaultValue={d.notes ?? ""} maxLength={1500} placeholder="Comentarios: qué querés destacar, promociones, profesionales, dirección…" className={field} />
          </div>
          {offer.length > 0 && (
            <div className="card space-y-3 p-4">
              <b className="block">6. ¿Querés sumar algo más? (opcional)</b>
              {offer.map((e) => (
                <label key={e.key} className="flex items-start gap-2.5 rounded-xl border border-[var(--hair)] bg-[var(--s1)] p-2.5 text-sm">
                  <input type="checkbox" name={`x_${e.key}`} defaultChecked={d.extras?.includes(e.key)} className="mt-0.5 h-5 w-5 accent-[var(--pk)]" />
                  <span className="min-w-0 flex-1">
                    <b className="block font-semibold">{e.label}</b>
                    <small className="muted">{e.hint}</small>
                  </span>
                  <b className="brand shrink-0">+{formatPrice(Number(cfg[e.key]), "ARS")}</b>
                </label>
              ))}
            </div>
          )}
          {(cfg.inc || cfg.client || cfg.terms) && (
            <label className="flex items-start gap-2.5 text-sm">
              <input type="checkbox" name="terms_ok" required defaultChecked={!!d.terms_ok} className="mt-0.5 h-5 w-5 accent-[var(--pk)]" />
              <span>Leí qué incluye el armado y sus condiciones, y estoy de acuerdo.</span>
            </label>
          )}
          <Save>{req ? "Guardar cambios del pedido" : "Enviar mi pedido"}</Save>
        </form>
      )}
    </section>
  );
}
