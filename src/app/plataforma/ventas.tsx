// Panel maestro: solicitudes de prueba gratis, precio del abono y Mercado Pago de Mats.
import { Soc } from "@/components/icons";
import { tempPassword } from "@/lib/temp-password";
import { cookies, headers } from "next/headers";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { forget } from "@/lib/memo";
import { createClient } from "@/lib/supabase/server";
import { purgeSalesPages } from "@/lib/purge-pages";
import { waLink } from "@/lib/whatsapp";
import { TransferActions } from "./transfer-actions";

type Sb = Awaited<ReturnType<typeof createClient>>;
type Signup = { id: string; created_at: string; business: string; slug: string; owner: string; email: string; phone: string; city: string | null; status: string; business_id: string | null; toast?: boolean };

async function admin() {
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("is_platform_admin");
  if (!ok) redirect("/plataforma?error=NO_AUTORIZADO");
  return supabase;
}


async function approve(id: string) {
  "use server";
  const supabase = await admin();
  const pw = tempPassword();
  const { error } = await supabase.rpc("platform_approve_signup", { p_id: id, p_password: pw });
  if (error) redirect(`/plataforma?s=solicitudes&error=${encodeURIComponent(error.message.slice(0, 120))}`);
  // La contraseña temporal se muestra una sola vez (cookie de 10 minutos, no queda en el link).
  (await cookies()).set("mats_alta", JSON.stringify({ id, pw }), { httpOnly: true, maxAge: 600, path: "/plataforma", sameSite: "lax", secure: true });
  revalidatePath("/", "layout");
  redirect(`/plataforma?s=solicitudes#sol-${id}`);
}

async function discard(id: string) {
  "use server";
  const supabase = await admin();
  await supabase.from("signups").update({ status: "descartada" }).eq("id", id).eq("status", "nueva");
  redirect("/plataforma?s=solicitudes");
}

/** Mostrar u ocultar esta prueba en los avisos de «actividad reciente» de la página de ventas. */
async function setToast(id: string, on: boolean) {
  "use server";
  const supabase = await admin();
  await supabase.from("signups").update({ toast: on }).eq("id", id);
  revalidateTag("recent-sales", { expire: 0 });
  forget("recent-sales");
  redirect(`/plataforma?s=solicitudes#sol-${id}`);
}

async function removeSignup(id: string) {
  "use server";
  const supabase = await admin();
  await supabase.rpc("platform_delete_signup", { p_id: id });
  redirect("/plataforma?s=solicitudes");
}

export async function Solicitudes({ supabase }: { supabase: Sb }) {
  const { data } = await supabase.from("signups").select("*").order("created_at", { ascending: false }).limit(60);
  const list = (data ?? []) as Signup[];
  const jar = await cookies();
  let fresh: { id: string; pw: string } | null = null;
  try {
    fresh = JSON.parse(jar.get("mats_alta")?.value ?? "null");
  } catch {
    fresh = null;
  }
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const site = `${host.startsWith("localhost") ? "http" : "https"}://${host}`;
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("es-AR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" });
  const pending = list.filter((s) => s.status === "nueva");

  return (
    <section className="space-y-3">
      <h1 className="title-grad text-3xl">Solicitudes de prueba</h1>
      <p className="muted text-sm">
        Se anotan solas desde la página de Multi Mats ({site}/empezar). Tocá <b>Aprobar</b> y la tienda queda creada con contenido de muestra y los días de prueba
        de Configuración. Después le mandás el acceso por WhatsApp con un toque.
      </p>
      {list.length === 0 && <p className="card p-4 text-sm text-[var(--soft)]">Todavía no hay solicitudes.</p>}
      {pending.length > 0 && <p className="eyebrow">Por aprobar ({pending.length})</p>}
      <ul className="space-y-2">
        {list.map((s) => {
          const justNow = fresh?.id === s.id;
          const msg = justNow
            ? `¡Hola ${s.owner}! 🎉 Tu tienda ${s.business} ya está lista en Multi Mats.\n\n🏪 Tu tienda: ${site}/${s.slug}\n🔐 Tu panel: ${site}/${s.slug}/admin\n\n📧 Tu usuario:\n${s.email}\n\n🔑 Tu contraseña:\n${fresh!.pw}\n\nCuando entres, cambiá la contraseña en Más → Cuenta.\n\n📸 Medidas para que tu tienda luzca:\n• Logo: cuadrado 1000×1000, PNG con fondo transparente (o fondo negro, nunca blanco).\n• Banner: horizontal 1600×900, con tu nombre y lo importante en el centro.\n• Fotos de servicios: cuadradas 1080×1080, fotos reales de tu trabajo con buena luz.\n• Fondo (opcional): vertical 1080×1920, una textura suave sin texto.\n\nCualquier duda, escribime por acá.`
            : "";
          return (
            <li key={s.id} id={`sol-${s.id}`} className={`card scroll-mt-4 space-y-2 !rounded-xl p-3 ${s.status === "nueva" ? "border-amber-400/40" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <b className="block text-[15px]">{s.business}</b>
                  <span className="block text-[12.5px] text-[var(--soft)]">
                    /{s.slug} · {s.owner} · {s.city ?? "—"}
                  </span>
                  <span className="block text-[12.5px] text-[var(--soft)]">
                    {s.email} · {s.phone}
                  </span>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] ${
                    s.status === "nueva" ? "bg-amber-400/15 text-amber-200" : s.status === "aprobada" ? "bg-emerald-400/15 text-emerald-200" : "bg-zinc-500/20 text-[var(--soft)]"
                  }`}
                >
                  {s.status === "nueva" ? "Nueva" : s.status === "aprobada" ? "Aprobada" : "Descartada"} · {fmt(s.created_at)}
                </span>
              </div>
              {s.status === "nueva" && (
                <div className="grid grid-cols-[1fr_auto_auto] gap-2">
                  <form action={approve.bind(null, s.id)}>
                    <button className="btn btn-primary !min-h-11">✅ Aprobar y crear tienda</button>
                  </form>
                  <a href={waLink(s.phone, `¡Hola ${s.owner}! Te escribo de Multi Mats por tu tienda ${s.business} 😊`)} target="_blank" className="chip !h-11">
                    💬
                  </a>
                  <form action={discard.bind(null, s.id)}>
                    <button className="chip !h-11">Descartar</button>
                  </form>
                </div>
              )}
              {justNow && (
                <div className="space-y-2 rounded-xl border border-emerald-400/40 bg-emerald-400/[.06] p-3 text-sm">
                  <p>
                    ✅ Tienda creada. Contraseña temporal: <b className="select-all">{fresh!.pw}</b>
                  </p>
                  <a href={waLink(s.phone, msg)} target="_blank" className="btn btn-primary !min-h-11">
                    💬 Mandarle el acceso por WhatsApp
                  </a>
                  <p className="muted text-xs">La contraseña se muestra solo unos minutos. Si la perdés, cambiala desde Tiendas.</p>
                </div>
              )}
              {s.status === "aprobada" && !justNow && s.business_id && (
                <a href={`/${s.slug}/admin`} className="brand text-[13px] underline">
                  Ir al panel de la tienda
                </a>
              )}
              {s.status === "aprobada" && s.business_id && (
                <form action={setToast.bind(null, s.id, s.toast === false)} className="flex flex-wrap items-center gap-2 text-[12.5px]">
                  <span className="muted">📣 Avisos de la web de ventas: {s.toast === false ? "oculta" : "se muestra como «empezó su prueba gratis»"}</span>
                  <button className="chip !h-8 !px-3 text-[12px]">{s.toast === false ? "Mostrar" : "Ocultar (es una prueba mía)"}</button>
                </form>
              )}
              {s.status !== "nueva" && (
                <details className="text-[12.5px]">
                  <summary className="cursor-pointer text-red-300">Eliminar solicitud</summary>
                  <p className="muted mt-1">
                    {s.status === "aprobada" && s.business_id ? "Esta solicitud tiene tienda creada: para borrar todo, eliminá la tienda desde Tiendas." : "Se borra la solicitud y su email y WhatsApp quedan libres para otra prueba."}
                  </p>
                  {!(s.status === "aprobada" && s.business_id) && (
                    <form action={removeSignup.bind(null, s.id)} className="mt-2">
                      <button className="chip !h-9 border-red-400/50 text-red-300">Eliminar para siempre</button>
                    </form>
                  )}
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

async function saveSales(form: FormData) {
  "use server";
  const supabase = await admin();
  const n = (k: string, min: number, max: number) => {
    const v = Number(String(form.get(k) ?? "").replace(/\./g, "").replace(",", "."));
    return Number.isFinite(v) && v >= min ? Math.min(max, Math.round(v)) : null;
  };
  await supabase
    .from("platform_cfg")
    .update({
      price_month: n("price", 1, 10_000_000),
      trial_days: n("trial", 1, 90) ?? 15,
      plan_days: n("plan_days", 7, 365) ?? 30,
      early_pct: n("early", 0, 90) ?? 0,
      grace_days: n("grace", 0, 30) ?? 0,
      founder_pct: n("fpct", 0, 90) ?? 0,
      founder_slots: n("slots", 0, 100000) ?? 100,
      year_months: n("months", 1, 12) ?? 10,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
  revalidateTag("mats-offer", { expire: 0 });
  forget("mats-offer");
  await purgeSalesPages();
  redirect("/plataforma?s=config&ok_ventas=1#ventas");
}

async function saveMatsMp(form: FormData) {
  "use server";
  const supabase = await admin();
  const off = form.get("off") === "1";
  const tok = String(form.get("token") ?? "").trim();
  const { error } = await supabase.rpc("platform_set_mp", { p_token: off ? null : tok });
  revalidateTag("mats-offer", { expire: 0 });
  forget("mats-offer");
  await purgeSalesPages();
  redirect(`/plataforma?s=config&mp=${error ? "error" : off ? "off" : "ok"}#ventas`);
}

/** % de descuento extra por pagar el plan con transferencia (0 a 30). */
async function saveTpct(form: FormData) {
  "use server";
  const supabase = await admin();
  await supabase.rpc("platform_set_transfer_pct", { p: Math.max(0, Math.min(30, Number(form.get("tpct")) || 0)) });
  forget("mats-offer");
  revalidateTag("stores", { expire: 0 });
  await purgeSalesPages();
  redirect("/plataforma?s=config#tpct");
}

async function saveBank(form: FormData) {
  "use server";
  const supabase = await admin();
  const v = (k: string, n: number) => String(form.get(k) ?? "").trim().slice(0, n);
  await supabase.rpc("platform_set_bank", { p: { alias: v("alias", 40), cbu: v("cbu", 30), titular: v("titular", 80), banco: v("banco", 60), cuit: v("cuit", 20) } });
  revalidateTag("stores", { expire: 0 });
  forget("mats-bank");
  await purgeSalesPages();
  redirect("/plataforma?s=config&ok_bank=1#banco");
}

async function reviewTransfer(id: number, ok: boolean): Promise<{ error?: string }> {
  "use server";
  const supabase = await admin();
  const { data, error } = await supabase.rpc("platform_transfer_review", { p_id: id, p_ok: ok });
  // Sin redirect: la tarjeta se actualiza al instante (botón de WhatsApp incluido) y el resto del panel se refresca solo.
  revalidatePath("/plataforma");
  if (error) return { error: error.message.slice(0, 120) };
  const r = String(data ?? "ok");
  return r === "ok" || r === "ya_revisado" ? {} : { error: r === "monto_menor" ? "el monto es menor al precio del plan" : r };
}

/** Mensaje de WhatsApp que manda Mats al aprobar (texto pedido por Maty, sin cambios). */
const PAID_MSG = "¡Muchas gracias por confiar en Multi Mats! Tu pago fue acreditado y ya tenés tus credenciales para ingresar al panel. Ante cualquier consulta, estamos a tu disposición para ayudarte";

/**
 * Pagos por transferencia: Mats mira el comprobante y aprueba (activa el plan y, si es una compra nueva,
 * recién ahí sale el mail con el usuario y la contraseña) o rechaza. Después, WhatsApp de un toque.
 */
export async function Transferencias({ supabase }: { supabase: Sb }) {
  const r2 = await supabase.rpc("platform_transfers2");
  // Antes de publicar el SQL de la ronda 31 la función nueva no existe: se usa la lista vieja.
  const list = r2.error ? ((await supabase.rpc("platform_transfers")).data ?? []).map((t) => ({ ...t, kind: "abono", chg: null, email: null, first: false })) : (r2.data ?? []);
  if (!list.length) return null;
  const { data: meta } = await supabase.rpc("plan_meta");
  const pub = (path: string) => supabase.storage.from("media").getPublicUrl(path).data.publicUrl;
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("es-AR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" });
  const pend = list.filter((t) => t.status === "pendiente").length;
  // Ordenados: primero los pendientes (más viejos arriba, para atenderlos en orden) y después el resto, lo más nuevo arriba.
  const sorted = [...list].sort((a, b) =>
    a.status === "pendiente" && b.status === "pendiente"
      ? Date.parse(a.created_at) - Date.parse(b.created_at)
      : a.status === "pendiente"
        ? -1
        : b.status === "pendiente"
          ? 1
          : Date.parse(b.created_at) - Date.parse(a.created_at),
  );
  return (
    <details id="transferencias" open={pend > 0} className="card group scroll-mt-4 overflow-hidden [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
        <span className="text-xl">💸</span>
        <b className="min-w-0 flex-1 text-[16px]">Planes pagos por transferencia</b>
        {pend > 0 && <b className="grid h-7 min-w-7 place-items-center rounded-full bg-[var(--pk)] px-2 text-[13px] text-black">{pend}</b>}
        <span className="muted text-lg transition group-open:rotate-180">⌄</span>
      </summary>
      <div className="space-y-3 border-t border-[var(--hair)] p-3">
      {sorted.map((t) => {
        const ok = t.status === "aprobado" || t.status === "aprobada";
        const no = t.status === "rechazado" || t.status === "rechazada";
        const what =
          t.kind === "cambio"
            ? `Cambio a ${meta?.[t.chg?.tier ?? t.tier]?.label ?? t.tier}${t.chg?.extra ? ` + ${t.chg.extra} prof.` : ""}${t.chg?.courses ? ` + ${t.chg.courses} cursos` : ""} (diferencia por los días que faltan)`
            : `${meta?.[t.tier]?.label ?? t.tier}${t.extra_pros ? ` + ${t.extra_pros} prof.` : ""} · ${t.year ? "1 año" : "1 mes"}`;
        return (
          <div key={t.id} className={`card space-y-2.5 p-3 ${t.status === "pendiente" ? "!border-[var(--gold-line)]" : ""}`}>
            <div className="flex items-center gap-3">
              <a href={pub(t.path)} target="_blank" rel="noreferrer" className="block h-20 w-16 shrink-0 overflow-hidden rounded-lg border border-[var(--line)] bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pub(t.path)} alt="Comprobante" loading="lazy" className="h-full w-full object-cover" />
              </a>
              <div className="min-w-0 flex-1 text-sm">
                <b className="block">
                  {t.name}
                  {t.first && <span className="ml-1.5 rounded-full border border-[var(--gold-line)] px-2 py-0.5 align-middle text-[10.5px] font-semibold text-[var(--pk)]">Compra nueva</span>}
                </b>
                <small className="muted block">/{t.slug} · {what}</small>
                <small className="block font-semibold">${Number(t.amount).toLocaleString("es-AR")}</small>
                <small className="muted block">
                  {fmt(t.created_at)} · {t.status === "pendiente" ? "⏳ Pendiente" : ok ? "✅ Aprobado" : no ? "❌ Rechazado" : t.status}
                </small>
              </div>
            </div>
            <TransferActions id={t.id} status={t.status} phone={t.phone} name={t.name} paidMsg={PAID_MSG} act={reviewTransfer} />
          </div>
        );
      })}
      </div>
    </details>
  );
}

export async function VentasConfig({ supabase, mp, saved, bankSaved }: { supabase: Sb; mp?: string; saved?: boolean; bankSaved?: boolean }) {
  const [{ data: cfg }, { data: offer }, { data: bank }] = await Promise.all([
    supabase.from("platform_cfg").select("price_month, trial_days, plan_days, early_pct, grace_days, founder_pct, founder_slots, year_months").eq("id", 1).maybeSingle(),
    supabase.rpc("mats_offer"),
    supabase.rpc("mats_bank"),
  ]);
  const b = bank ?? {};
  const connected = Boolean((offer as { mp?: boolean } | null)?.mp);
  const field = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";
  return (
    <div id="ventas" className="scroll-mt-4 space-y-3">
      <form action={saveSales} className="card space-y-3 p-4">
        <b className="block">💲 Precio y prueba gratis</b>
        <p className="muted text-xs">Se muestran en la página de venta de Multi Mats. El abono se cobra por Mercado Pago a tu cuenta.</p>
        <div className="grid grid-cols-3 gap-2 text-sm">
          <label className="space-y-1">
            <span className="muted">Abono por mes ($)</span>
            <input name="price" inputMode="numeric" defaultValue={cfg?.price_month ?? ""} placeholder="Ej: 9900" className={field} />
          </label>
          <label className="space-y-1">
            <span className="muted">Días de prueba</span>
            <input name="trial" inputMode="numeric" defaultValue={cfg?.trial_days ?? 15} className={field} />
          </label>
          <label className="space-y-1">
            <span className="muted">Días por pago</span>
            <input name="plan_days" inputMode="numeric" defaultValue={cfg?.plan_days ?? 30} className={field} />
          </label>
        </div>
        <b className="block pt-2">🎯 Para cerrar ventas</b>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <label className="space-y-1">
            <span className="muted">% off si paga durante la prueba (0 = no)</span>
            <input name="early" inputMode="numeric" defaultValue={cfg?.early_pct ?? 0} className={field} />
          </label>
          <label className="space-y-1">
            <span className="muted">Días de gracia al vencer</span>
            <input name="grace" inputMode="numeric" defaultValue={cfg?.grace_days ?? 3} className={field} />
          </label>
          <label className="space-y-1">
            <span className="muted">Descuento fundador (% para siempre, 0 = no)</span>
            <input name="fpct" inputMode="numeric" defaultValue={cfg?.founder_pct ?? 0} placeholder="Ej: 20" className={field} />
          </label>
          <label className="space-y-1">
            <span className="muted">Lugares de fundador</span>
            <input name="slots" inputMode="numeric" defaultValue={cfg?.founder_slots ?? 100} className={field} />
          </label>
          <label className="col-span-2 space-y-1">
            <span className="muted">Plan anual: cuántos meses paga por 1 año (10 = 2 meses gratis)</span>
            <input name="months" inputMode="numeric" defaultValue={cfg?.year_months ?? 10} className={field} />
          </label>
        </div>
        <p className="muted text-xs">
          El descuento fundador se aplica sobre el precio del plan que elige cada tienda (ej. 20% = Esencial $37.500 → $30.000, Studio Total $119.500 → $95.600) y les queda para siempre a las primeras tiendas que pagan, hasta completar los lugares. El descuento por pagar en la prueba se suma arriba del precio que le toque. Referidos: cada tienda que llega con el link de otra y paga le regala {cfg?.plan_days ?? 30} días a la que la invitó.
        </p>
        {saved && <p className="text-sm text-emerald-300">✓ Guardado</p>}
        <button className="btn btn-primary !w-auto px-5">Guardar</button>
      </form>

      <div className="card space-y-3 p-4">
        <b className="block">⚡ Cobrar los abonos con tu Mercado Pago</b>
        <p className="text-sm text-[var(--soft)]">
          {connected
            ? "Conectado ✅. Cada tienda ve «Pagar abono» en su panel; cuando paga, se le suman los días sola y pasa a plan completo."
            : "Pegá tu Access Token de producción (empieza con APP_USR-). Lo sacás en mercadopago.com.ar/developers/panel → Tus integraciones → Credenciales de producción."}
        </p>
        {mp === "ok" && <p className="text-sm text-emerald-300">✓ Mercado Pago conectado.</p>}
        {mp === "error" && <p className="text-sm text-red-300">Esa clave no parece válida. Tiene que empezar con APP_USR-.</p>}
        <form action={saveMatsMp} className="flex flex-wrap gap-2">
          <input name="token" placeholder="APP_USR-..." autoComplete="off" className={`min-w-0 flex-1 ${field}`} />
          <button className="btn btn-primary !w-auto px-5">{connected ? "Cambiar" : "Conectar"}</button>
        </form>
        {connected && (
          <form action={saveMatsMp}>
            <input type="hidden" name="off" value="1" />
            <button className="text-[12.5px] text-red-300 underline">Desconectar</button>
          </form>
        )}
      </div>

      <form id="tpct" action={saveTpct} className="card scroll-mt-4 flex flex-wrap items-end gap-3 p-4">
        <label className="min-w-0 flex-1 space-y-1 text-sm">
          <b className="block">Descuento por pagar con transferencia</b>
          <span className="muted block text-xs">Se descuenta solo al elegir transferencia (al contratar, al renovar y al subir de plan). 0 = sin descuento.</span>
          <span className="flex items-center gap-2">
            <input name="tpct" type="number" min={0} max={30} step={1} defaultValue={Number((offer as { tpct?: number } | null)?.tpct ?? 3)} className={`${field} !w-24`} />
            <span className="muted">%</span>
          </span>
        </label>
        <button className="btn btn-outline !min-h-11 !w-auto px-4 text-sm">Guardar</button>
      </form>

      <form id="banco" action={saveBank} className="card scroll-mt-4 space-y-3 p-4">
        <b className="block">🏦 Tus datos para cobrar planes por transferencia</b>
        <p className="muted text-xs">Los ve quien contrata un plan desde la página de ventas y elige transferencia. Para terminar tiene que subir el comprobante, sí o sí. Te llega a Solicitudes para aprobarlo.</p>
        <div className="grid gap-2 text-sm sm:grid-cols-2">
          {(
            [
              ["alias", "Alias", 40],
              ["cbu", "CBU / CVU", 30],
              ["titular", "Titular de la cuenta", 80],
              ["banco", "Banco o billetera", 60],
              ["cuit", "CUIT / CUIL (opcional)", 20],
            ] as const
          ).map(([k, t, n]) => (
            <label key={k} className="space-y-1">
              <span className="muted">{t}</span>
              <input name={k} maxLength={n} defaultValue={b[k] ?? ""} className={field} />
            </label>
          ))}
        </div>
        {bankSaved && <p className="text-sm text-emerald-300">✓ Guardado</p>}
        <button className="btn btn-primary !w-auto px-5">Guardar datos</button>
      </form>
    </div>
  );
}
