import { OffCalendar } from "@/components/off-calendar";
import { oops } from "@/lib/oops";
import Loading from "@/app/[slug]/admin/loading";
import { refreshStore } from "@/lib/business";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { Field, NoAccess, Save } from "@/components/form";
import { num, requireMember, txt } from "@/lib/admin";
import { cfg, dayKey, nowMs } from "@/lib/slots";
import type { Booking, BookingConfig, Business, DaySchedule, Order, Staff } from "@/types/db";
import { BlockForm } from "../block-form";
import { BookingList } from "../booking-card";
import { HiddenList } from "./hidden-list";
import { betaOn } from "@/lib/beta";
import { RulesWizard } from "@/components/rules-wizard";
import { bookingViews } from "../turnos-data";
import { hasFeature } from "@/lib/features";
import { Caja, Espera, Retoques, Semana, Stats } from "./extra";
import { OverForm } from "../over-form";
import { StaffHoursEditor } from "./staff-hours";
import { DiaColumnas } from "./dia";
import { AgendaStory } from "@/components/agenda-story";

export const metadata = { title: "Turnos" };

const DAYS = [
  ["1", "Lunes"],
  ["2", "Martes"],
  ["3", "Miércoles"],
  ["4", "Jueves"],
  ["5", "Viernes"],
  ["6", "Sábado"],
  ["0", "Domingo"],
] as const;

const time = (v: string, d: string) => (/^\d{2}:\d{2}$/.test(v) ? v : d);

export default function Page({ params, searchParams }: PageProps<"/[slug]/admin/agenda">) {
  return (
    <Suspense fallback={<Loading />}>
      <Turnos params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const SECTIONS = [
  ["agenda", "📅 Agenda", null],
  ["dia", "👥 Día por profesional", null],
  ["semana", "🗓️ Semana", "semana"],
  ["caja", "💵 Caja del día", "cobros"],
  ["espera", "⏳ Espera", "espera"],
  ["retoques", "💅 Retoques", "retoque"],
  ["resumen", "📊 Estadísticas", null],
  ["config", "⚙️ Configuración", null],
] as const;

async function Turnos({
  params,
  searchParams,
}: Pick<PageProps<"/[slug]/admin/agenda">, "params" | "searchParams">) {
  const { slug } = await params;
  const sp = await searchParams;
  const s = typeof sp.s === "string" ? sp.s : "agenda";
  const v = typeof sp.v === "string" ? sp.v : "proximos";
  const { biz, supabase, member, owner, can } = await requireMember(slug);
  if (!member || !can("turnos")) return <NoAccess />;

  const now = nowMs();
  const since = new Date(now - 30 * 864e5).toISOString();
  const [{ data }, { data: staffRows }] = await Promise.all([
    supabase.from("bookings").select("*, order:orders(*)").eq("business_id", biz.id).gte("starts_at", since).order("starts_at").limit(500),
    supabase.from("staff").select("*").eq("business_id", biz.id),
  ]);
  const rows = (data ?? []) as unknown as (Booking & { order?: Order | null })[];
  // Los eliminados desde el panel no cuentan en ninguna lista ni estadística: solo en Historial → Eliminados.
  const all = rows.filter((b) => !b.hidden_at);
  const hidden = rows.filter((b) => b.hidden_at).reverse();
  const today = dayKey(now, biz.tz);
  const tomorrow = dayKey(now + 864e5, biz.tz);
  const kOf = (b: Booking) => dayKey(Date.parse(b.starts_at), biz.tz);
  const live = (b: Booking) => b.status === "pendiente" || b.status === "reservado";
  const upcoming = all.filter((b) => Date.parse(b.ends_at) >= now && (live(b) || b.status === "bloqueado"));
  const counts = {
    confirmar: all.filter((b) => b.status === "pendiente" && Date.parse(b.ends_at) >= now).length,
    hoy: all.filter((b) => live(b) && kOf(b) === today).length,
    reservados: upcoming.filter((b) => b.status === "reservado").length,
    cancelados: all.filter((b) => b.status === "cancelado" && Date.parse(b.starts_at) >= now - 30 * 864e5).length,
  };
  const manana = upcoming.filter((b) => live(b) && kOf(b) === tomorrow);
  const history = all.filter((b) => Date.parse(b.ends_at) < now || b.status === "cancelado" || b.status === "completado").reverse();

  const list =
    v === "manana"
      ? manana
      : v === "historial"
        ? history
        : v === "confirmar"
          ? upcoming.filter((b) => b.status === "pendiente")
          : v === "hoy"
            ? upcoming.filter((b) => kOf(b) === today)
            : v === "cancelados"
              ? all.filter((b) => b.status === "cancelado").reverse()
              : upcoming;
  const views = s === "agenda" && v !== "bloquear" && v !== "sobreturno" ? await bookingViews(supabase, biz, list, (staffRows ?? []) as Staff[]) : [];
  const hiddenViews = s === "agenda" && v === "historial" && hidden.length ? await bookingViews(supabase, biz, hidden, (staffRows ?? []) as Staff[]) : [];
  const staff = ((staffRows ?? []) as Staff[]).filter((x) => x.active).map((x) => ({ id: x.id, name: x.name }));
  const { data: itemRows } =
    v === "sobreturno"
      ? await supabase.from("items").select("id,name,duration_min,price").eq("business_id", biz.id).eq("kind", "service").order("sort")
      : { data: [] };
  const items = (itemRows ?? []).map((i) => ({ id: i.id, name: i.name, duration: i.duration_min ?? 60, price: Number(i.price) }));

  const href = (q: Record<string, string>) => `/${slug}/admin/agenda?${new URLSearchParams({ s, ...q })}`;
  const tile = (k: string, n: number, label: string, tone: string) => (
    <Link
      href={href({ v: k })}
      className={`card flex flex-col items-center justify-center !rounded-xl px-1 py-3 text-center transition ${v === k ? "ring-1 ring-[var(--pk)]" : ""} ${tone}`}
    >
      <b className="text-[26px] font-bold leading-none">{n}</b>
      <span className="mt-1 text-[11.5px] leading-tight text-[var(--soft)]">{label}</span>
    </Link>
  );
  const action = (k: string, label: string, tone: string) => (
    <Link
      href={href({ v: k })}
      className={`flex min-h-11 items-center justify-center rounded-xl border px-3 text-center text-[13.5px] font-semibold transition hover:brightness-125 ${
        v === k ? "border-transparent [background:var(--metal)] text-[#17130b]" : tone
      }`}
    >
      {label}
    </Link>
  );

  const paused = Boolean(biz.booking.paused);
  return (
    <section className="space-y-4">
      {/* Pedido Maty: controles compactos (interruptores) para que los turnos sean lo principal. */}
      {owner && (hasFeature(biz, "turnero") || !paused) && (
        <div className={`card divide-y divide-[var(--hair)] !rounded-2xl px-3.5 py-1 ${paused ? "!border-red-400/50" : ""}`}>
          {hasFeature(biz, "turnero") && (
            <div className="py-2">
              <form action={toggleBooking.bind(null, slug, !paused)} className="flex items-center gap-3">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${paused ? "bg-red-400" : "bg-emerald-400"}`} />
                <span className="min-w-0 flex-1 text-[14px] font-semibold">
                  Turnero online <small className={`font-normal ${paused ? "text-red-300" : "text-[var(--soft)]"}`}>{paused ? "· apagado, nadie puede reservar" : "· recibiendo reservas"}</small>
                </span>
                <Switch on={!paused} label={paused ? "Encender turnero" : "Apagar turnero"} />
              </form>
              <details className="group [&_summary::-webkit-details-marker]:hidden">
                <summary className="muted cursor-pointer list-none pl-[22px] text-[12px] underline-offset-2 hover:underline">¿Para qué sirve y cómo funciona?</summary>
                <div className="muted space-y-1 pl-[22px] pt-1 text-[12px] leading-snug">
                  <p>Es el interruptor de las reservas online de tu tienda. Prendido, tus clientes eligen servicio, día y horario y reservan solos las 24 horas.</p>
                  <p>Apagado, nadie puede reservar desde la página: la tienda se sigue viendo, pero en lugar de los horarios aparece un aviso de que las reservas están pausadas y que te escriban por WhatsApp. Sirve para vacaciones, licencias o cuando tenés la agenda completa.</p>
                  <p>Apagarlo no borra ni cambia nada: los turnos ya reservados siguen igual y desde acá los seguís manejando. Cuando lo volvés a prender, todo vuelve a funcionar al instante.</p>
                </div>
              </details>
            </div>
          )}
          {!paused && (
            <form action={toggleNowa.bind(null, slug, biz.booking.nowa?.on === false)} className="py-2">
              <div className="flex items-center gap-3">
                <span className="text-[14px]">⏳</span>
                <span className="min-w-0 flex-1 text-[14px] font-semibold">Liberar reservas sin comprobante</span>
                <Switch on={biz.booking.nowa?.on !== false} label={biz.booking.nowa?.on === false ? "Encender" : "Apagar"} />
              </div>
              <details className="group [&_summary::-webkit-details-marker]:hidden">
                <summary className="muted cursor-pointer list-none pl-7 text-[12px] underline-offset-2 hover:underline">¿Cómo funciona?</summary>
                <p className="muted pl-7 pt-1 text-[12px] leading-snug">
                  Si alguien reserva por transferencia y no envía el comprobante: a los {biz.booking.nowa?.warn ?? 15} minutos le avisamos por mail y a vos en Novedades; a los {biz.booking.nowa?.free ?? 30} minutos el horario se libera solo. Nunca toca turnos confirmados o pagados.
                </p>
              </details>
            </form>
          )}
        </div>
      )}
      <div className="card space-y-3 p-4">
        <p className="eyebrow">Secciones de turnos</p>
        <div className="grid grid-cols-3 gap-2">
          {SECTIONS.filter(([k, , f]) => (!f || hasFeature(biz, f)) && ((k !== "caja" && k !== "resumen") || can("caja"))).map(([k, label]) => (
            <Link
              key={k}
              href={`/${slug}/admin/agenda?s=${k}`}
              className={`flex min-h-11 items-center justify-center rounded-xl border px-2 text-center text-[13px] font-semibold ${
                s === k ? "border-transparent [background:var(--metal)] text-[#17130b]" : "border-[var(--gold-line)] text-[var(--ink)]"
              }`}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      {s === "config" ? (
        owner ? (
          <>
            {betaOn(slug) && (
              <RulesWizard
                slug={slug}
                ctx={{ name: biz.name, address: biz.contact?.address, days: biz.booking.days, transfer: !!biz.payments?.transfer, mp: !!(biz.payments?.mp || biz.payments?.mpauto) }}
                start={{ ...(typeof biz.booking.dep === "number" ? { dep: biz.booking.dep } : {}), ...(biz.booking.change_hours ? { hours: biz.booking.change_hours } : {}), ...(biz.booking.self ? { self: !!biz.booking.self.on } : {}) }}
                current={{ policy: biz.booking.policy ?? "", policies: biz.brand.studio?.policies ?? "", faq: biz.brand.studio?.faq ?? [], studio: hasFeature(biz, "studio") }}
              />
            )}
            <AgendaConfig slug={slug} biz={biz} />
            <CareConfig slug={slug} biz={biz} supabase={supabase} />
            <StaffHoursEditor slug={slug} biz={biz} staff={(staffRows ?? []) as Staff[]} saved={typeof sp.ok === "string" ? sp.ok : undefined} />
          </>
        ) : (
          <NoAccess owner />
        )
      ) : s === "dia" ? (
        <DiaColumnas slug={slug} biz={biz} supabase={supabase} d={typeof sp.d === "string" ? sp.d : ""} now={now} />
      ) : s === "semana" && hasFeature(biz, "semana") ? (
        <Semana slug={slug} biz={biz} supabase={supabase} w={Number(sp.w) || 0} now={now} />
      ) : s === "espera" && hasFeature(biz, "espera") ? (
        <Espera slug={slug} biz={biz} supabase={supabase} />
      ) : s === "retoques" && hasFeature(biz, "retoque") ? (
        <Retoques slug={slug} biz={biz} supabase={supabase} now={now} />
      ) : (s === "caja" || s === "resumen") && !can("caja") ? (
        <NoAccess />
      ) : s === "caja" && hasFeature(biz, "cobros") ? (
        <Caja slug={slug} biz={biz} supabase={supabase} d={typeof sp.d === "string" ? sp.d : ""} now={now} />
      ) : s === "resumen" ? (
        hasFeature(biz, "stats") ? (
          <Stats slug={slug} biz={biz} supabase={supabase} p={Number(sp.p) || 30} now={now} owner={owner} />
        ) : (
          <Resumen biz={biz} all={all} />
        )
      ) : (
        <>
          <div className="card space-y-3 p-4">
            <p className="eyebrow">Tu agenda</p>
            <div className="grid grid-cols-4 gap-2">
              {tile("confirmar", counts.confirmar, "Por confirmar", "border-amber-400/40")}
              {tile("hoy", counts.hoy, "Turnos hoy", "")}
              {tile("proximos", counts.reservados, "Reservados", "border-emerald-400/40")}
              {tile("cancelados", counts.cancelados, "Cancelados", "border-red-400/50 text-red-300")}
            </div>
          </div>
          <div className="card space-y-3 p-4">
            <p className="eyebrow">Mostrar y acciones</p>
            <div className="grid grid-cols-2 gap-2">
              {action("manana", `🔔 Recordar mañana (${manana.length})`, "border-emerald-400/45 bg-emerald-400/[.06] text-emerald-200")}
              {action("proximos", "Próximos", "border-[var(--gold-line)] text-[var(--ink)]")}
              {action("historial", `🗂️ Historial (${history.length})`, "border-sky-400/40 bg-sky-400/[.05] text-sky-200")}
              {action("bloquear", "🚫 Bloquear horario", "border-red-400/45 bg-red-500/[.06] text-red-300")}
              {hasFeature(biz, "sobreturno") && action("sobreturno", "➕ Cargar un turno extra", "col-span-2 border-violet-400/45 bg-violet-400/[.06] text-violet-200")}
              <div className="col-span-2">
                <AgendaStory slug={slug} bizId={biz.id} name={biz.name} logo={biz.brand?.logo} color={/^#[0-9a-f]{6}$/i.test(biz.brand?.primary ?? "") ? biz.brand.primary! : "#d4aa55"} tz={biz.tz} config={biz.booking} social={biz.contact} />
              </div>
            </div>
          </div>
          {v === "bloquear" ? (
            <BlockForm slug={slug} staff={staff} today={today} />
          ) : v === "sobreturno" && hasFeature(biz, "sobreturno") ? (
            <OverForm slug={slug} staff={staff} today={today} items={items} />
          ) : (
            <>
              <h2 className="title-grad text-[28px] leading-none">
                {v === "manana"
                  ? "Turnos de mañana"
                  : v === "historial"
                    ? "Historial"
                    : v === "confirmar"
                      ? "Por confirmar"
                      : v === "hoy"
                        ? "Turnos de hoy"
                        : v === "cancelados"
                          ? "Cancelados"
                          : "Próximos turnos"}
              </h2>
              {v === "manana" && manana.length > 0 && (
                <p className="muted text-sm">Tocá «🔔 Recordatorio» en cada turno para mandarle el aviso por WhatsApp.</p>
              )}
              {v === "historial" && betaOn(slug) && <HiddenList slug={slug} rows={hiddenViews.map((h) => ({ id: h.id, when: h.when, service: h.service, client: h.client, status: h.statusLabel }))} />}
              <BookingList items={views} slug={slug} bizName={biz.name} tz={biz.tz} empty="No hay turnos para mostrar acá." />
            </>
          )}
        </>
      )}
    </section>
  );
}

function Resumen({ biz, all }: { biz: Business; all: Booking[] }) {
  const now = nowMs();
  const past30 = all.filter((b) => Date.parse(b.starts_at) <= now);
  const done = past30.filter((b) => b.status === "completado" || b.status === "reservado");
  const total = done.reduce((a, b) => a + Number(b.price), 0);
  const cancel = past30.filter((b) => b.status === "cancelado").length;
  const byService = new Map<string, number>();
  done.forEach((b) => byService.set(b.service, (byService.get(b.service) ?? 0) + 1));
  const top = [...byService.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const money = new Intl.NumberFormat("es-AR", { style: "currency", currency: biz.currency || "ARS", maximumFractionDigits: 0 });
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {[
          [String(done.length), "Turnos atendidos"],
          [money.format(total), "Facturado"],
          [String(cancel), "Cancelados"],
        ].map(([n, l]) => (
          <div key={l} className="card !rounded-xl px-2 py-3 text-center">
            <b className="brand block text-[20px] leading-tight">{n}</b>
            <span className="muted text-[11.5px]">{l}</span>
          </div>
        ))}
      </div>
      <div className="card space-y-2 p-4">
        <p className="eyebrow">Más pedidos (últimos 30 días)</p>
        {top.length === 0 && <p className="muted text-sm">Todavía no hay turnos atendidos.</p>}
        {top.map(([name, n]) => (
          <div key={name} className="flex justify-between gap-3 text-sm">
            <span className="truncate">{name}</span>
            <b>{n}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Encender o apagar el turnero de ESTA tienda. No borra horarios, servicios ni turnos ya agendados. */
async function toggleBooking(slug: string, on: boolean) {
  "use server";
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) await oops("NO_AUTORIZADO");
  const { error } = await supabase.from("businesses").update({ booking: { ...biz.booking, paused: on } }).eq("id", biz.id);
  if (error) await oops(error.message);
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
}

async function toggleNowa(slug: string, on: boolean) {
  "use server";
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) await oops("NO_AUTORIZADO");
  const { error } = await supabase.from("businesses").update({ booking: { ...biz.booking, nowa: { ...biz.booking.nowa, on } } }).eq("id", biz.id);
  if (error) await oops(error.message);
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
}

async function save(slug: string, form: FormData) {
  "use server";
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) await oops("NO_AUTORIZADO");
  const days: Record<string, DaySchedule> = {};
  for (const [k] of DAYS) {
    const from = time(txt(form, `from${k}`, 5), "09:00");
    const to = time(txt(form, `to${k}`, 5), "18:00");
    days[k] = { on: form.get(`on${k}`) === "on" && to > from, from, to };
  }
  const off = txt(form, "off", 12000)
    .split(/[\s,]+/)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  const booking: BookingConfig = {
    ...biz.booking,
    change_hours: num(form, "self_h", 1, 168, 24),
    // Cambios y cancelaciones por el cliente (igual que Luciana).
    self: {
      on: form.get("self_on") === "on",
      h: num(form, "self_h", 1, 168, 24),
      mv: form.get("self_mv") === "on",
      cx: form.get("self_cx") === "on",
      mx: num(form, "self_mx", 0, 10, 1),
      txt: txt(form, "self_txt", 140),
    },
    step: num(form, "step", 5, 240, 30),
    dep: num(form, "dep", 0, 100, 30),
    hold: num(form, "hold", 0, 168, 24),
    lead: num(form, "lead", 0, 720, 2),
    ahead: num(form, "ahead", 1, 120, 30),
    days,
    off: [...new Set(off)].sort(),
    policy: txt(form, "policy", 1000),
  };
  const { error } = await supabase
    .from("businesses")
    .update({ booking })
    .eq("id", biz.id);
  if (error) await oops(error.message);
  revalidatePath(`/${slug}`, "layout");
  refreshStore(slug, biz.id);
}

/** Guarda los cuidados después del servicio (texto por servicio), como Luciana. */
async function saveCare(slug: string, form: FormData) {
  "use server";
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner) await oops("NO_AUTORIZADO");
  const care: Record<string, string> = {};
  for (const [k, v] of form.entries()) {
    if (!k.startsWith("care_")) continue;
    const t = String(v).trim().slice(0, 1200);
    if (t) care[k.slice(5)] = t;
  }
  const { error } = await supabase
    .from("businesses")
    .update({ booking: { ...biz.booking, care } })
    .eq("id", biz.id);
  if (error) await oops(error.message);
  revalidatePath(`/${slug}/admin`, "layout");
}

/** «Cuidados después del servicio»: el texto que sale con el botón «Enviar cuidados» de cada turno realizado. */
async function CareConfig({ slug, biz, supabase }: { slug: string; biz: Business; supabase: Awaited<ReturnType<typeof requireMember>>["supabase"] }) {
  const { data } = await supabase.from("items").select("id,name").eq("business_id", biz.id).eq("kind", "service").order("sort").order("created_at");
  const items = (data ?? []) as { id: string; name: string }[];
  if (!items.length) return null;
  const C = biz.booking.care ?? {};
  const n = items.filter((i) => String(C[i.id] ?? "").trim()).length;
  return (
    <details className="card max-w-xl p-0 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
        <span className="text-[20px]">💅</span>
        <span className="min-w-0 flex-1">
          <b className="block text-[15px]">Cuidados después del servicio</b>
          <small className="muted">
            {n} de {items.length} servicios con texto
          </small>
        </span>
        <span className="muted">▾</span>
      </summary>
      <form action={saveCare.bind(null, slug)} className="space-y-3 px-4 pb-4">
        <p className="muted text-[13px]">Escribí los cuidados de cada servicio. En los turnos realizados aparece el botón «💅 Enviar cuidados», que se los manda al cliente por WhatsApp con un toque.</p>
        {items.map((i) => (
          <label key={i.id} className="block space-y-1 text-sm">
            <span className="font-semibold">{i.name}</span>
            <textarea
              name={`care_${i.id}`}
              rows={3}
              maxLength={1200}
              defaultValue={C[i.id] ?? ""}
              placeholder="Ej: No mojar por 24 h. Evitar sauna y pileta por 48 h."
              className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]"
            />
          </label>
        ))}
        <Save />
      </form>
    </details>
  );
}

function AgendaConfig({ slug, biz }: { slug: string; biz: Business }) {
  const c = cfg(biz.booking);

  return (
    <form action={save.bind(null, slug)} className="max-w-xl space-y-4">
      <h1 className="title-grad text-3xl">Días y horarios</h1>
      <div className="space-y-2">
        {DAYS.map(([k, label]) => {
          const d = c.days[k] ?? { on: false, from: "09:00", to: "18:00" };
          return (
            <div
              key={k}
              className="grid grid-cols-[7rem_1fr_1fr] items-center gap-3 text-sm"
            >
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  name={`on${k}`}
                  defaultChecked={d.on}
                  className="h-4 w-4"
                />
                {label}
              </label>
              <input
                type="time"
                name={`from${k}`}
                defaultValue={d.from}
                className="rounded-xl border border-[var(--line)] bg-[var(--s1)] text-[var(--ink)] p-2"
              />
              <input
                type="time"
                name={`to${k}`}
                defaultValue={d.to}
                className="rounded-xl border border-[var(--line)] bg-[var(--s1)] text-[var(--ink)] p-2"
              />
            </div>
          );
        })}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="Minutos entre turnos"
          name="step"
          type="number"
          defaultValue={c.step}
          min={5}
          max={240}
        />
        <Field
          label="Seña (%)"
          name="dep"
          type="number"
          defaultValue={c.dep}
          min={0}
          max={100}
          hint="0 = sin seña, se paga el total."
        />
        <Field
          label="Horas para pagar antes de liberar el turno"
          name="hold"
          type="number"
          defaultValue={c.hold}
          min={0}
          max={168}
        />

        <Field
          label="Anticipación mínima (horas)"
          name="lead"
          type="number"
          defaultValue={c.lead}
          min={0}
          max={720}
        />
        <Field
          label="Días visibles hacia adelante"
          name="ahead"
          type="number"
          defaultValue={c.ahead}
          min={1}
          max={120}
        />
      </div>
      <OffCalendar name="off" initial={c.off} today={new Intl.DateTimeFormat("en-CA", { timeZone: biz.tz }).format(nowMs())} />
      <SelfConfig biz={biz} />
      <label className="block space-y-1 text-sm">
        <span className="muted">Política de turnos (una regla por línea)</span>
        <textarea
          name="policy"
          rows={4}
          defaultValue={biz.booking.policy ?? ""}
          className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] text-[var(--ink)] p-2.5"
        />
      </label>
      <Save />
    </form>
  );
}

/** «Cambios y cancelaciones por el cliente» (mismas opciones que Luciana Moyano Studio). */
function SelfConfig({ biz }: { biz: Business }) {
  const s = { on: true, h: Number(biz.booking?.change_hours ?? 24), mv: true, cx: true, mx: 1, txt: "Si cancelás el turno, la seña no se devuelve.", ...(biz.booking?.self ?? {}) };
  const off = !hasFeature(biz, "reagendar");
  const sel = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";
  const sw = (name: string, label: string, on: boolean) => (
    <label className="flex items-center gap-2.5 rounded-xl border border-[var(--hair)] p-2.5 text-sm">
      <input type="checkbox" name={name} defaultChecked={on} className="h-4 w-4 accent-[var(--pk)]" />
      {label}
    </label>
  );
  return (
    <fieldset className="card space-y-3 p-4">
      <legend className="eyebrow px-1">🔁 Cambios y cancelaciones por el cliente</legend>
      <p className="muted text-[13px]">
        El cliente recibe un link para cambiar el día u horario o cancelar su turno sola, hasta el tiempo que elijas. El horario se libera solo y te llega un aviso.
      </p>
      {off && <p className="text-[13px] text-amber-200">Este módulo está apagado para tu tienda. Pedile a Mats que lo active.</p>}
      {sw("self_on", "Permitir que el cliente gestione su turno", s.on !== false)}
      <label className="block space-y-1 text-sm">
        <span className="muted">Hasta cuántas horas antes del turno</span>
        <select name="self_h" defaultValue={String(s.h)} className={sel}>
          {[2, 3, 6, 12, 24, 48, 72].map((h) => (
            <option key={h} value={h}>
              {h} horas antes
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        {sw("self_mv", "Puede cambiar el día u horario", s.mv !== false)}
        {sw("self_cx", "Puede cancelar el turno", s.cx !== false)}
      </div>
      <label className="block space-y-1 text-sm">
        <span className="muted">Cuántas veces puede cambiar el mismo turno</span>
        <select name="self_mx" defaultValue={String(s.mx ?? 1)} className={sel}>
          {[1, 2, 3, 0].map((n) => (
            <option key={n} value={n}>
              {n === 0 ? "Sin límite" : n === 1 ? "1 vez" : `${n} veces`}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1 text-sm">
        <span className="muted">Aviso al cancelar</span>
        <input name="self_txt" defaultValue={s.txt} maxLength={140} className={sel} />
      </label>
    </fieldset>
  );
}

/** Interruptor compacto (es el botón del formulario: al tocarlo cambia el estado). */
function Switch({ on, label }: { on: boolean; label: string }) {
  return (
    <button aria-label={label} title={label} className={`relative h-7 w-12 shrink-0 rounded-full border transition ${on ? "border-transparent [background:var(--metal)]" : "border-[var(--line)] bg-white/10"}`}>
      <span className={`absolute top-0.5 h-[22px] w-[22px] rounded-full shadow transition-all ${on ? "left-[22px] bg-[#17130b]" : "left-0.5 bg-[var(--soft)]"}`} />
    </button>
  );
}
