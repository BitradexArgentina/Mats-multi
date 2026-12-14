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
import { HOURS_PRESETS, REQ_STATUS, setupIncluded, type SetupRequest } from "@/lib/setup";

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
  const [{ data: meta }, { data: reqRow }] = await Promise.all([
    supabase.rpc("plan_meta"),
    supabase.from("setup_requests").select("*").eq("business_id", biz.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const req = reqRow as SetupRequest | null;
  const inc = setupIncluded(biz, meta as Record<string, { setup_inc?: boolean }>);
  const d = req?.data ?? {};
  const field = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";

  if (!inc && !req)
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
        <p className="eyebrow">Configuración incluida</p>
        <h1 className="title-grad text-3xl">Te armamos la tienda</h1>
        <p className="muted text-sm">Mandanos todo en este formulario, sin WhatsApp de por medio. Nosotros cargamos servicios, fotos, logo, banner y horarios. Lo único que queda para vos son tus datos de cobro: esos no los vemos.</p>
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
            <label className="flex items-center gap-3 text-sm">
              <input name="color" type="color" defaultValue={d.color || biz.brand?.primary || "#d4aa55"} className="h-11 w-16 cursor-pointer rounded-lg border border-[var(--line)] bg-[var(--s1)] p-1" />
              <span className="muted">Tu color de marca</span>
            </label>
          </div>
          <div className="card space-y-3 p-4">
            <b className="block">5. Para conocerte</b>
            <input name="instagram" defaultValue={d.instagram ?? ""} maxLength={120} placeholder="Tu Instagram (ej: @minegocio)" className={field} />
            <textarea name="notes" rows={4} defaultValue={d.notes ?? ""} maxLength={1500} placeholder="Comentarios: qué querés destacar, promociones, profesionales, dirección…" className={field} />
          </div>
          <Save>{req ? "Guardar cambios del pedido" : "Enviar mi pedido"}</Save>
        </form>
      )}
    </section>
  );
}
