import Loading from "@/app/[slug]/admin/loading";
import { LogoutButton } from "@/components/logout-button";
import Link from "next/link";
import { betaOn } from "@/lib/beta";
import { PanelSearch } from "@/components/panel-search";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { MatsBrand } from "@/components/mats-brand";
import { FirstSteps } from "@/components/first-steps";
import { InstallApp } from "@/components/install-app";
import { SetupProgress } from "@/components/setup-progress";
import { Referidos } from "@/components/referidos";
import { PushButton } from "@/components/push-button";
import { AgendaStory } from "@/components/agenda-story";
import { hasFeature, planLabel } from "@/lib/features";
import { RemindersCard } from "./reminders-card";
import { getBusiness } from "@/lib/business";
import { formatPrice } from "@/lib/format";
import { nowMs } from "@/lib/slots";
import { createClient } from "@/lib/supabase/server";
import type { Order } from "@/types/db";
import { markSeen } from "./actions";
import { waLink } from "@/lib/whatsapp";
import { Musica } from "./music-player";
import { musicList } from "@/lib/music";
import { academiaCourses, academiaOn } from "@/lib/academia";
import { Soc } from "@/components/icons";
import { requireMember } from "@/lib/admin";
import { wizardPending } from "@/lib/setup";
import { PlanNow } from "@/components/plan-now";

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
  const [{ data: allowed }, { data: orders }, { data: cfg }, { data: seenRows }, { data: itemRows }, { data: wins }, { data: refs }, { data: evRows }] = await Promise.all([
    supabase.rpc("is_member", { p_business: biz.id }),
    supabase.from("orders").select("*").eq("business_id", biz.id).order("created_at", { ascending: false }).limit(30),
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
  // Academia: estudiantes esperando aprobación (pago por transferencia, seña o cuota con comprobante).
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

  // Tienda nueva: la primera vez, el dueño arranca con el asistente de 30 minutos (puede salir cuando quiera).
  const wizard = wizardPending(biz);
  const { payOwner, owner } = await requireMember(slug);
  if (wizard && !biz.brand?.wz && payOwner) redirect(`/${slug}/admin/empezar`);

  const $ = (n: number) => formatPrice(Number(n), biz.currency);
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
  // Otros movimientos (gift cards, lista de espera, cambios de el cliente, retoques, cumpleaños, turnos de mañana).
  const fmtWhen = (iso: string) =>
    new Intl.DateTimeFormat("es-AR", { timeZone: biz.tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  const events = ((evRows ?? []) as { id: string; icon: string; title: string; body: string; url: string; created_at: string }[])
    .filter((e) => !seen.has(`e:${e.id}`))
    .map((e) => ({ ref: `e:${e.id}`, icon: e.icon, title: e.title, text: e.body, when: fmtWhen(e.created_at), to: e.url || `/${slug}/admin`, hot: false, at: e.created_at }));
  const allNotices = [...notices, ...events].sort((a, b) =>
    b.at.localeCompare(a.at),
  );
  const news = allNotices.length;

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
    { key: "wa", icon: <Soc k="wa" size={20} />, title: "Poné tu WhatsApp", text: "Para que los clientes te escriban.", href: `/${slug}/admin/marca`, done: !!biz.contact?.whatsapp },
    { key: "share", icon: "📲", title: "Compartí tu tienda", text: "Link para Instagram y QR para el local.", href: `/${slug}/admin/compartir`, done: false },
  ];

  return (
    <section className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
      {/* Saludo corto + accesos útiles (sin repetir lo que ya está arriba o en Turnos). */}
      <div className="card space-y-3 px-4 py-4 text-center lg:col-span-2">
        <div className="flex items-center justify-center gap-3">
          {biz.brand.logo ? <BrandLogo src={biz.brand.logo} alt={biz.name} className="h-12 max-w-[40%]" /> : <MatsBrand className="w-20 shrink-0" />}
          <div className="min-w-0 text-left">
            <h1 className="font-head text-[18px] font-bold leading-tight">¡Hola, emprendedor@! 👋</h1>
            {wins && wins.turnos > 0 ? (
              <p className="text-[12.5px] leading-snug text-[var(--soft)]">
                Ya recibiste <b className="brand">{wins.turnos} {wins.turnos === 1 ? "reserva" : "reservas"}</b>
                {wins.plata > 0 && (
                  <>
                    {" "}por <b className="brand">{formatPrice(wins.plata, biz.currency)}</b>
                  </>
                )}
                . ¡Seguí así!
              </p>
            ) : (
              <p className="text-[12.5px] text-[var(--soft)]">Tu centro de gestión.</p>
            )}
          </div>
        </div>
        {aca && (
          <nav className="grid grid-cols-2 gap-2 text-[13px] font-semibold" aria-label="Paneles">
            <span className="btn btn-primary !min-h-10 !px-2 !text-[13px]">Panel de la tienda</span>
            <a href={`/${slug}/academia#/panel`} className="btn btn-outline !min-h-10 !px-2 !text-[13px]">
              Panel de la academia
            </a>
            {hasFeature(biz, "turnero") && (
              <a href={`/${slug}`} className="btn btn-outline !min-h-10 !px-2 !text-[13px]">
                Ir a la tienda
              </a>
            )}
            <a href={`/${slug}/academia`} className={`btn btn-outline !min-h-10 !px-2 !text-[13px]${hasFeature(biz, "turnero") ? "" : " col-span-2"}`}>
              Ir a la web académica
            </a>
          </nav>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-[var(--hair)] pt-3">
          <FirstSteps
            steps={[
              { icon: "🎨", title: "Tu marca", text: "Subí logo y banner, elegí colores y letras con vista previa.", href: `/${slug}/admin/marca` },
              { icon: "💅", title: "Tus servicios", text: "Cargá cada servicio con foto, precio, duración y la persona que lo da.", href: `/${slug}/admin/catalogo` },
              { icon: "👤", title: "Quién atiende", text: "Poné el nombre real de cada profesional y sus días y horarios.", href: `/${slug}/admin/catalogo#equipo` },
              { icon: "💳", title: "Cómo te pagan", text: "Cargá tu alias/CBU y Mercado Pago para recibir señas.", href: `/${slug}/admin/cobros` },
              { icon: "🔔", title: "Avisos", text: "Tocá «Activar avisos» para enterarte al instante de cada reserva." },
              { icon: "📲", title: "App del panel", text: "Instalá el panel como app para tenerlo a mano en tu celular." },
              { icon: "🔗", title: "Compartí tu tienda", text: "Link para Instagram y WhatsApp, y QR para imprimir.", href: `/${slug}/admin/compartir` },
            ]}
          />
          {hasFeature(biz, "push") && <PushButton />}
          <InstallApp />
          {hasFeature(biz, "soporte") && cfg?.support_wa && (
            <a href={waLink(cfg.support_wa, `Hola Mats! Te escribo desde el panel de ${biz.name}. Necesito ayuda con:`)} target="_blank" rel="noopener" className="chip !h-10 gap-2">
              🛟 Soporte
            </a>
          )}
          {!aca && (
            <Link href={`/${slug}`} className="chip !h-10 gap-2">
              🏪 Ver tienda
            </Link>
          )}
        </div>
      </div>

      {/* «¿Qué querés hacer?»: lleva directo a la pantalla que se busca. */}
      <div className="lg:col-span-2">
        <PanelSearch slug={slug} aca={!!aca} />
      </div>

      {/* Lo más importante: novedades. */}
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

      {hasFeature(biz, "turnero") && hasFeature(biz, "avisos") && (
        <Suspense fallback={null}>
          <RemindersCard slug={slug} businessId={biz.id} tz={biz.tz} supabase={supabase} />
        </Suspense>
      )}

      {aca && acaRows.length > 0 && <AcademiaPend slug={slug} rows={acaRows as unknown as AcaRow[]} courses={acaCourses} money={$} tz={biz.tz} />}

      {wizard && (
        <Link href={`/${slug}/admin/empezar`} className="card flex items-center gap-3 border-[var(--pk)] p-4">
          <span className="text-3xl">🚀</span>
          <span className="min-w-0 flex-1">
            <b className="block text-[15px]">Armá tu tienda en 30 minutos</b>
            <span className="block text-[12.5px] text-[var(--soft)]">
              Paso {Math.min(8, (biz.brand?.wz?.s ?? 0) + 1)} de 8: rubro, datos, logo, equipo, precios, horarios, cobro y listo.
            </span>
          </span>
          <span className="text-[var(--pk)]">→</span>
        </Link>
      )}
      {owner && betaOn(slug) && (
        <Link href={`/${slug}/admin/carga-rapida`} className="card flex items-center gap-3 border-[var(--gold-line)] p-4 lg:col-span-2">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl [background:var(--metal)] text-[20px]">⚡</span>
          <span className="min-w-0 flex-1">
            <b className="block text-[15px]">Carga rápida con IA</b>
            <small className="muted block text-[12.5px] leading-snug">Servicios desde una foto, marca, textos, reglas{hasFeature(biz, "academia") ? " y academia" : ""}: todo en una pantalla.</small>
          </span>
          <span className="text-[var(--pk)]">→</span>
        </Link>
      )}
      {/* «Armá tu academia en minutos» (en prueba: solo tiendas BETA con academia). */}
      {owner && betaOn(slug) && hasFeature(biz, "academia") && (
        <Link href={`/${slug}/admin/academia-rapida`} className="card flex items-center gap-3 border-[var(--gold-line)] p-4 lg:col-span-2">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl [background:var(--metal)] text-[20px]">⚡</span>
          <span className="min-w-0 flex-1">
            <b className="block text-[15px]">Armá tu academia en minutos</b>
            <small className="muted block text-[12.5px] leading-snug">Portada, reglas, banner y cursos desde su programa, con ayuda de la IA.</small>
          </span>
          <span className="text-[var(--pk)]">→</span>
        </Link>
      )}
      <SetupProgress slug={slug} steps={setup} />
      {/* Guía corta para seguir mejorando (pedido Maty): a mano y discreta, sin tapar nada. */}
      {owner && !wizard && (
        <Link href={`/${slug}/admin/guia`} className="flex items-center gap-2.5 rounded-xl border border-[var(--hair)] px-3 py-2.5 text-[13px] text-[var(--soft)] transition hover:brightness-125">
          <span className="text-[16px]">🧭</span>
          <span className="min-w-0 flex-1">Seguí mejorando tu tienda: guía corta según tu plan</span>
          <span className="text-[var(--pk)]">→</span>
        </Link>
      )}

      {/* Plan vigente e invitación al siguiente (solo el dueño, con plan pago). */}
      {owner && <PlanNow slug={slug} biz={biz} supabase={supabase} />}

      {/* Agenda para historias (como Luciana): imagen del día con horarios libres y reservados. */}
      {hasFeature(biz, "turnero") && (
        <AgendaStory slug={slug} bizId={biz.id} name={biz.name} logo={biz.brand?.logo} color={/^#[0-9a-f]{6}$/i.test(biz.brand?.primary ?? "") ? biz.brand.primary! : "#d4aa55"} tz={biz.tz} config={biz.booking} social={biz.contact} />
      )}
      {/* Referidos: cada negocio que traiga y active su plan le suma 1 mes gratis. */}
      {biz.plan !== "gratis" && <Referidos slug={slug} name={biz.name} count={refs ?? 0} plan={{ key: biz.tier || "pro", label: biz.tier === "total" ? "Studio Total" : biz.tier === "academia" ? "Academia" : planLabel(biz.tier || "pro") }} />}

      {hasFeature(biz, "musica") && <Musica list={musicList(biz.panel)} slug={slug} />}
    </section>
  );
}

type AcaRow = { id: number; name: string | null; status: string; course_id: string; data: { s?: Record<string, unknown> } | null; created_at: string };

/** Inicio: estudiantes de la academia para aprobar, claros y en orden (lo más nuevo arriba). */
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
          No hay estudiantes esperando. Los pagos por Mercado Pago se aprueban solos y el acceso les llega por mail.{" "}
          <a href={panel} className="brand underline-offset-2 hover:underline">
            Abrir panel de la academia
          </a>
        </p>
      ) : (
        <>
          <p className="text-[13px] text-[var(--soft)]">Revisá el comprobante y tocá «Aceptar»: el estudiante recibe su usuario, su clave y el comprobante por mail al instante.</p>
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
                    <b className="block truncate text-[14.5px]">{r.name || "Estudiante"}</b>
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
