import Loading from "@/app/[slug]/admin/loading";
import { LogoutButton } from "@/components/logout-button";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { MatsBrand } from "@/components/mats-brand";
import { FirstSteps } from "@/components/first-steps";
import { InstallApp } from "@/components/install-app";
import { SetupProgress } from "@/components/setup-progress";
import { Referidos } from "@/components/referidos";
import { PushButton } from "@/components/push-button";
import { hasFeature } from "@/lib/features";
import { getBusiness } from "@/lib/business";
import { formatPrice } from "@/lib/format";
import { dayKey, nowMs } from "@/lib/slots";
import { createClient } from "@/lib/supabase/server";
import type { Booking, Order } from "@/types/db";
import { markSeen } from "./actions";
import { FraseDelDia, Soporte } from "./panel-extras";
import { Musica } from "./music-player";
import { musicList } from "@/lib/music";
import { academiaCourses, academiaOn } from "@/lib/academia";

export const metadata = { title: "Panel" };

export default function AdminPage({ params }: PageProps<"/[slug]/admin">) {
  return (
    <Suspense fallback={<Loading />}>
      <Admin params={params} />
    </Suspense>
  );
}

const PAY_LABEL = { transfer: "Transferencia", mp: "Mercado Pago", vip: "VIP" } as const;

async function Admin({ params }: Pick<PageProps<"/[slug]/admin">, "params">) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  const supabase = await createClient();

  const { data: claims } = await supabase.auth.getClaims();
  if (!claims) redirect(`/login?next=/${slug}/admin`);

  // Todo en paralelo: permisos y datos a la vez (la base igual no muestra nada si no es del equipo).
  const now = nowMs();
  const [{ data: allowed }, { data: master }, { data: orders }, { data: bookings }, { data: cfg }, { data: seenRows }, { data: itemRows }, { data: wins }, { data: refs }, { data: evRows }] = await Promise.all([
    supabase.rpc("is_member", { p_business: biz.id }),
    supabase.rpc("is_platform_admin"),
    supabase.from("orders").select("*").eq("business_id", biz.id).order("created_at", { ascending: false }).limit(30),
    supabase
      .from("bookings")
      .select("*")
      .eq("business_id", biz.id)
      .gte("ends_at", new Date(now - 6 * 36e5).toISOString())
      .in("status", ["pendiente", "reservado"])
      .order("starts_at")
      .limit(100),
    hasFeature(biz, "soporte") ? supabase.from("platform_cfg").select("support_wa").eq("id", 1).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("notice_seen").select("ref").eq("business_id", biz.id).gte("seen_at", new Date(now - 30 * 864e5).toISOString()),
    supabase.from("items").select("name, media").eq("business_id", biz.id).eq("active", true).limit(60),
    supabase.rpc("biz_wins", { p_business: biz.id }),
    supabase.rpc("ref_count", { p_business: biz.id }),
    supabase
      .from("biz_events")
      .select("id, icon, title, body, url, created_at")
      .eq("business_id", biz.id)
      .gte("created_at", new Date(now - 14 * 864e5).toISOString())
      .order("created_at", { ascending: false })
      .limit(40),
  ]);
  // Academia: alumnos esperando aprobación (pago por transferencia, seña o cuota con comprobante).
  const aca = academiaOn(biz);
  const [acaRows, acaCourses] = aca
    ? await Promise.all([
        supabase
          .from("academia_students")
          .select("id, name, status, course_id, data, created_at")
          .eq("business_id", biz.id)
          .or("status.eq.pendiente,data->s->>pst.eq.pendiente")
          .order("created_at", { ascending: false })
          .limit(20)
          .then((r) => r.data ?? []),
        academiaCourses(biz.id),
      ])
    : [[], []];
  if (!allowed) {
    return (
      <section className="space-y-2">
        <h1 className="title-grad text-3xl">Sin acceso</h1>
        <p className="muted text-sm">Tu cuenta no administra {biz.name}.</p>
        <p className="muted text-sm">Cerrá esta sesión y entrá con el usuario y la contraseña del negocio.</p>
        <LogoutButton next={`/${biz.slug}/admin`} label="Cerrar sesión y entrar con otra cuenta" className="btn btn-primary mt-2" />
      </section>
    );
  }

  const $ = (n: number) => formatPrice(Number(n), biz.currency);
  const all = (bookings ?? []) as Booking[];
  const today = dayKey(now, biz.tz);
  const toConfirm = all.filter((b) => b.status === "pendiente");
  const todays = all.filter((b) => b.status === "reservado" && dayKey(Date.parse(b.starts_at), biz.tz) === today);
  const seen = new Set((seenRows ?? []).map((r) => r.ref));
  // Cada pedido de los últimos 14 días es un aviso hasta que se marca como leído o se toca «Ver».
  const notices = ((orders ?? []) as Order[])
    .filter((o) => Date.parse(o.created_at) >= now - 14 * 864e5 && !seen.has(`o:${o.id}`))
    .map((o) => {
      const who = `${o.customer.n ?? ""} ${o.customer.a ?? ""}`.trim() || "Cliente";
      const review = o.pay_status === "pendiente";
      const off = o.status === "cancelado";
      return {
        ref: `o:${o.id}`,
        icon: off ? "❌" : review ? "🧾" : "✅",
        title: off ? `Reserva cancelada #${o.no}` : review ? `Nueva reserva #${o.no} · pago por revisar` : `Reserva pagada #${o.no}`,
        text: `${who} · ${$(review ? o.due : o.total)}${review ? ` por ${PAY_LABEL[o.pay]}` : ""}`,
        when: new Intl.DateTimeFormat("es-AR", { timeZone: biz.tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(o.created_at)),
        to: `/${slug}/admin/agenda?v=${review ? "confirmar" : off ? "cancelados" : "proximos"}`,
        hot: review,
        at: o.created_at,
      };
    });
  // Otros movimientos (gift cards, lista de espera, cambios de la clienta, retoques, cumpleaños, turnos de mañana).
  const fmtWhen = (iso: string) =>
    new Intl.DateTimeFormat("es-AR", { timeZone: biz.tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  const events = ((evRows ?? []) as { id: string; icon: string; title: string; body: string; url: string; created_at: string }[])
    .filter((e) => !seen.has(`e:${e.id}`))
    .map((e) => ({ ref: `e:${e.id}`, icon: e.icon, title: e.title, text: e.body, when: fmtWhen(e.created_at), to: e.url || `/${slug}/admin`, hot: false, at: e.created_at }));
  const allNotices = [...notices, ...events].sort((a, b) =>
    b.at.localeCompare(a.at),
  );
  const news = allNotices.length;
  const email = String(claims.claims.email ?? "");

  // Arranque guiado: qué le falta a la tienda (lo de muestra de Mats no cuenta como hecho).
  const SEED = ["Lifting de pestañas", "Perfilado de cejas", "Esmaltado semipermanente", "Limpieza facial profunda"];
  const own = (u?: string) => !!u && !u.startsWith("/brand/");
  const itemsList = (itemRows ?? []) as { name: string; media: { type: string; url: string }[] | null }[];
  const p = biz.payments ?? {};
  const setup = [
    { key: "logo", icon: "🎨", title: "Subí tu logo", text: "Tu logo y tu banner arriba de la tienda.", href: `/${slug}/admin/marca`, done: own(biz.brand.logo) },
    {
      key: "items",
      icon: "💅",
      title: "Cargá tus servicios",
      text: "Con foto, precio y duración. Podés editar los de muestra.",
      href: `/${slug}/admin/catalogo`,
      done: itemsList.some((i) => !SEED.includes(i.name) || (i.media ?? []).some((m) => own(m.url))),
    },
    {
      key: "hours",
      icon: "📅",
      title: "Elegí tus días y horarios",
      text: "Cuándo atendés y cada cuánto se dan turnos.",
      href: `/${slug}/admin/agenda?s=config`,
      done: Object.values(biz.booking?.days ?? {}).some((d) => d?.on),
    },
    {
      key: "pay",
      icon: "💳",
      title: "Configurá cómo cobrás",
      text: "Alias o CBU para la seña, o Mercado Pago.",
      href: `/${slug}/admin/cobros`,
      done: !!(p.alias || p.cbu || p.cvu || p.mpauto || p.mplink),
    },
    { key: "wa", icon: "💬", title: "Poné tu WhatsApp", text: "Para que las clientas te escriban.", href: `/${slug}/admin/marca`, done: !!biz.contact?.whatsapp },
    { key: "share", icon: "📲", title: "Compartí tu tienda", text: "Link para Instagram y QR para el local.", href: `/${slug}/admin/compartir`, done: false },
  ];

  return (
    <section className="space-y-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 lg:space-y-0">
      {/* Bienvenida como el panel de Luciana */}
      <div className="card relative space-y-4 overflow-hidden px-4 pb-5 pt-6 text-center lg:col-span-2">
        <div className="flex justify-center">
          {biz.brand.logo ? (
            <BrandLogo src={biz.brand.logo} alt={biz.name} className="h-20 max-w-[78%]" />
          ) : (
            <MatsBrand full className="w-48" />
          )}
        </div>
        <div className="space-y-1">
          <h1 className="font-head text-[26px] font-bold leading-tight">¡Hola, emprendedor@! 👋</h1>
          <p className="text-[14.5px] text-[var(--soft)]">
            Bienvenida a tu <b className="text-[var(--ink)]">centro de gestión</b>.
            <br />
            Tu negocio, tus ideas y tu crecimiento, en un solo lugar.
          </p>
        </div>
        <div className="flex flex-wrap items-start justify-center gap-2">
          <span className="chip !h-auto flex-col !items-start !py-1.5 text-left">
            <b className="text-[13px]">👑 {master ? "Propietario de la plataforma" : "Dueño/a de la tienda"}</b>
            <small className="muted text-[11.5px]">{email}</small>
          </span>
          <FirstSteps
            steps={[
              { icon: "🎨", title: "Tu marca", text: "Subí logo y banner, elegí colores y letras con vista previa.", href: `/${slug}/admin/marca` },
              { icon: "💅", title: "Tus servicios", text: "Cargá servicios con foto, precio, duración y seña.", href: `/${slug}/admin/catalogo` },
              { icon: "📅", title: "Horarios", text: "Definí días y horarios de atención en Turnos → Configuración.", href: `/${slug}/admin/agenda?s=config` },
              { icon: "💳", title: "Cobros", text: "Cargá tu alias/CBU y Mercado Pago para recibir señas.", href: `/${slug}/admin/cobros` },
              { icon: "🔔", title: "Avisos", text: "Tocá «Activar avisos» para enterarte al instante de cada reserva." },
              { icon: "📲", title: "App del panel", text: "Instalá el panel como app para tenerlo a mano en tu celular." },
              { icon: "🔗", title: "Compartí tu tienda", text: "Link para Instagram y WhatsApp, y QR para imprimir.", href: `/${slug}/admin/compartir` },
            ]}
          />
          <InstallApp />
          {hasFeature(biz, "push") && <PushButton />}
          <Link href={`/${slug}`} className="chip !h-10 gap-2">
            🏪 Ver tienda
          </Link>
        </div>
      </div>

      {aca && <AcademiaPend slug={slug} rows={acaRows as unknown as AcaRow[]} courses={acaCourses} money={$} tz={biz.tz} />}

      <SetupProgress slug={slug} steps={setup} />

      {/* Lo que ya ganó con Multi Mats: la mejor razón para quedarse. */}
      {wins && wins.turnos > 0 && (
        <div className="card flex items-center gap-3 p-3.5">
          <span className="text-3xl">🏆</span>
          <p className="text-[13.5px] leading-snug">
            Con Multi Mats ya recibiste <b className="brand">{wins.turnos} {wins.turnos === 1 ? "reserva" : "reservas"}</b>
            {wins.plata > 0 && (
              <>
                {" "}por <b className="brand">{formatPrice(wins.plata, biz.currency)}</b>
              </>
            )}{" "}
            de <b>{wins.clientas} {wins.clientas === 1 ? "clienta" : "clientas"}</b>. ¡Seguí así!
          </p>
        </div>
      )}

      {/* Referidos: cada negocio que traiga y active su plan le suma 1 mes gratis. */}
      <Referidos slug={slug} name={biz.name} count={refs ?? 0} />

      {hasFeature(biz, "frases") && <FraseDelDia dayKey={today} />}
      {hasFeature(biz, "musica") && <Musica list={musicList(biz.panel)} slug={slug} />}
      {hasFeature(biz, "soporte") && <Soporte phone={cfg?.support_wa ?? ""} biz={biz.name} />}

      <div className="grid grid-cols-3 gap-2 lg:col-span-2">
        <Link href={`/${slug}/admin/agenda?v=confirmar`} className="card !rounded-xl border-amber-400/40 px-2 py-3 text-center">
          <b className="block text-[24px] leading-none">{toConfirm.length}</b>
          <span className="muted text-[11.5px]">Por confirmar</span>
        </Link>
        <Link href={`/${slug}/admin/agenda?v=hoy`} className="card !rounded-xl px-2 py-3 text-center">
          <b className="block text-[24px] leading-none">{todays.length}</b>
          <span className="muted text-[11.5px]">Turnos hoy</span>
        </Link>
        <Link href={`/${slug}/admin/agenda`} className="card !rounded-xl border-emerald-400/40 px-2 py-3 text-center">
          <b className="block text-[24px] leading-none">{all.filter((b) => b.status === "reservado").length}</b>
          <span className="muted text-[11.5px]">Reservados</span>
        </Link>
      </div>

      <div className="card space-y-3 p-4 lg:col-span-2">
        <div className="flex items-center gap-2">
          <span className={`h-3 w-3 rounded-full ${news ? "bg-red-500 shadow-[0_0_0_4px_rgba(239,68,68,.2)]" : "bg-emerald-400"}`} />
          <h2 className="font-head text-[20px] font-bold">Novedades ({news})</h2>
          {news > 1 && (
            <form action={markSeen.bind(null, slug, allNotices.map((n) => n.ref), undefined)} className="ml-auto">
              <button className="text-[12.5px] text-[var(--soft)] underline-offset-2 hover:underline">Marcar todo leído</button>
            </form>
          )}
        </div>
        {news === 0 && <p className="muted text-sm">Todo al día. Cuando entre una reserva nueva te aparece acá.</p>}
        <ul className="space-y-2">
          {allNotices.map((n) => (
            <li
              key={n.ref}
              className={`flex items-center gap-3 rounded-xl border p-3 ${n.hot ? "border-amber-400/35 bg-amber-400/[.05]" : "border-[var(--hair)]"}`}
            >
              <span className="text-[20px] leading-none">{n.icon}</span>
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[14px]">{n.title}</b>
                <span className="block truncate text-[12.5px] text-[var(--soft)]">
                  {n.text} · {n.when}
                </span>
              </div>
              <form action={markSeen.bind(null, slug, [n.ref], undefined)}>
                <button className="h-9 rounded-full border border-[var(--hair)] px-3 text-[12.5px]">Leído</button>
              </form>
              <form action={markSeen.bind(null, slug, [n.ref], n.to)}>
                <button className="h-9 rounded-full [background:var(--metal)] px-3 text-[12.5px] font-semibold text-[#17130b]">Ver</button>
              </form>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

type AcaRow = { id: number; name: string | null; status: string; course_id: string; data: { s?: Record<string, unknown> } | null; created_at: string };

/** Inicio: alumnos de la academia para aprobar, claros y en orden (lo más nuevo arriba). */
function AcademiaPend({ slug, rows, courses, money, tz }: { slug: string; rows: AcaRow[]; courses: { id: string; t: string }[]; money: (n: number) => string; tz: string }) {
  const panel = `/${slug}/academia#/panel`;
  const when = (iso: string) => new Intl.DateTimeFormat("es-AR", { timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  return (
    <div className={`card space-y-3 p-4 lg:col-span-2 ${rows.length ? "border-amber-400/50" : ""}`}>
      <div className="flex items-center gap-2">
        <span className={`h-3 w-3 rounded-full ${rows.length ? "bg-amber-400 shadow-[0_0_0_4px_rgba(251,191,36,.2)]" : "bg-emerald-400"}`} />
        <h2 className="font-head text-[20px] font-bold">Academia · para aprobar ({rows.length})</h2>
      </div>
      {rows.length === 0 ? (
        <p className="muted text-sm">
          No hay alumnos esperando. Los pagos por Mercado Pago se aprueban solos y el acceso les llega por mail.{" "}
          <a href={panel} className="brand underline-offset-2 hover:underline">
            Abrir panel de la academia
          </a>
        </p>
      ) : (
        <>
          <p className="text-[13px] text-[var(--soft)]">Revisá el comprobante y tocá «Aceptar»: el alumno recibe su usuario, su clave y el comprobante por mail al instante.</p>
          <ul className="space-y-2">
            {rows.map((r) => {
              const s = r.data?.s ?? {};
              const cuota = s.pst === "pendiente";
              const kind = cuota ? `Cuota ${Number(s.paidN ?? 0) + 1} de ${Number(s.cuotas ?? 1)}` : s.mode === "senia" ? "Seña" : "Pago";
              const amt = Number((cuota ? s.pamt : s.amt) ?? 0);
              const course = courses.find((c) => c.id === r.course_id)?.t ?? "";
              return (
                <li key={r.id} className="flex items-center gap-3 rounded-xl border border-amber-400/35 bg-amber-400/[.05] p-3">
                  <span className="text-[20px] leading-none">🧾</span>
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-[14.5px]">{r.name || "Alumno"}</b>
                    <span className="block truncate text-[12.5px] text-[var(--soft)]">
                      {kind}
                      {amt > 0 ? ` · ${money(amt)}` : ""}
                      {course ? ` · ${course}` : ""} · {when(r.created_at)}
                    </span>
                  </div>
                  <a href={panel} className="h-9 shrink-0 rounded-full [background:var(--metal)] px-3 text-[12.5px] font-semibold leading-9 text-[#17130b]">
                    Revisar
                  </a>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
