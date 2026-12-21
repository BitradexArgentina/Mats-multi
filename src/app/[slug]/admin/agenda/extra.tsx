// Agenda semanal, caja del día y estadísticas (cada una con su interruptor por tienda).
import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { dayKey, dayParts, longDay, whenShort, zonedMs } from "@/lib/slots";
import type { createClient } from "@/lib/supabase/server";
import { waLink } from "@/lib/whatsapp";
import { clientMsg } from "@/lib/client-msg";
import { SITE } from "@/lib/trial-steps";
import type { Booking, Business, DaySchedule, Item, Order, Staff, Waitlist } from "@/types/db";
import { waitlistSet } from "../actions";
import { Commissions } from "./commissions";
import { WeekGrid } from "./week-grid";
import { bookingViews } from "../turnos-data";

type Sb = Awaited<ReturnType<typeof createClient>>;

const DOT: Record<string, string> = {
  reservado: "border-l-emerald-400",
  pendiente: "border-l-amber-400",
  completado: "border-l-sky-400",
  bloqueado: "border-l-zinc-400",
};
const PAY: Record<string, string> = { transfer: "Transferencia", mp: "Mercado Pago", vip: "VIP", local: "En el local" };
const shiftKey = (key: string, days: number, tz: string) => dayKey(zonedMs(key, 12 * 60, tz) + days * 864e5, tz);
const navBtn = "rounded-full border border-[var(--gold-line)] px-3.5 py-1.5 text-[13px] font-semibold";

/** Semana: grilla de lunes a domingo como la de Luciana; cada turno se toca para ver su ficha. */
export async function Semana({ slug, biz, supabase, w, now }: { slug: string; biz: Business; supabase: Sb; w: number; now: number }) {
  const today = dayKey(now, biz.tz);
  const dow = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes
  const monday = shiftKey(today, -dow + w * 7, biz.tz);
  const days = Array.from({ length: 7 }, (_, i) => shiftKey(monday, i, biz.tz));
  const from = new Date(zonedMs(days[0], 0, biz.tz)).toISOString();
  const to = new Date(zonedMs(days[6], 24 * 60, biz.tz)).toISOString();
  const [{ data }, { data: staffRows }] = await Promise.all([
    supabase
      .from("bookings")
      .select("*")
      .eq("business_id", biz.id)
      .is("hidden_at", null)
      .gte("starts_at", from)
      .lt("starts_at", to)
      .in("status", ["pendiente", "reservado", "completado", "bloqueado"])
      .order("starts_at"),
    supabase.from("staff").select("*").eq("business_id", biz.id),
  ]);
  const all = (data ?? []) as Booking[];
  const staff = (staffRows ?? []) as Staff[];
  const views = await bookingViews(supabase, biz, all, staff);
  // Rango de horas: el horario del negocio y el propio de cada profesional (igual que Luciana).
  const toMin = (t?: string) => {
    const [h, m] = String(t ?? "").split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const scheds = [biz.booking?.days ?? {}, ...staff.filter((x) => x.active).map((x) => ((x.hours as { days?: Record<string, DaySchedule> } | null)?.days ?? {}))];
  let fr = 24 * 60;
  let tt = 0;
  for (const sc of scheds) for (const d of Object.values(sc ?? {})) if (d?.on) {
    fr = Math.min(fr, toMin(d.from));
    tt = Math.max(tt, toMin(d.to));
  }
  const minOf = (iso: string) => {
    const k = dayKey(Date.parse(iso), biz.tz);
    return Math.round((Date.parse(iso) - zonedMs(k, 0, biz.tz)) / 60000);
  };
  for (const b of all) {
    fr = Math.min(fr, minOf(b.starts_at));
    tt = Math.max(tt, minOf(b.ends_at) || 24 * 60);
  }
  if (fr >= tt) {
    fr = 8 * 60;
    tt = 20 * 60;
  }
  fr = Math.floor(fr / 60) * 60;
  const step = Math.max(5, Number(biz.booking?.step) || 30);
  const RH = 26;
  const height = ((tt - fr) / step) * RH;
  const anyOn = (k: string) => {
    const wd = String(new Date(`${k}T12:00:00Z`).getUTCDay());
    return scheds.some((sc) => (sc as Record<string, DaySchedule | undefined>)?.[wd]?.on) && !(biz.booking?.off ?? []).includes(k);
  };
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const hours = [];
  for (let m = fr; m < tt; m += 60) hours.push({ label: hhmm(m), top: ((m - fr) / step) * RH });
  const blocks = all.map((b) => {
    const s = minOf(b.starts_at);
    const e = Math.max(s + 5, minOf(b.ends_at) || 24 * 60);
    return {
      id: b.id,
      k: dayKey(Date.parse(b.starts_at), biz.tz),
      top: Math.max(0, ((s - fr) / step) * RH),
      h: Math.max(RH - 2, ((e - s) / step) * RH - 2),
      time: hhmm(s),
      label: b.status === "bloqueado" ? "Bloqueado" : (b.customer?.n || b.service || "").split(" ")[0],
      st: b.status,
    };
  });
  const href = (n: number) => `/${slug}/admin/agenda?s=semana&w=${n}`;
  const p0 = dayParts(days[0]);
  const p6 = dayParts(days[6]);
  const lab = `${p0.day} ${p0.month} – ${p6.day} ${p6.month}`;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Link href={href(w - 1)} aria-label="Semana anterior" className="grid h-9 w-9 place-items-center rounded-full border border-[var(--line)] text-[22px]">
          ‹
        </Link>
        <span className="flex-1 text-center leading-tight">
          <b className="block">{w === 0 ? "Esta semana" : lab}</b>
          {w === 0 && <small className="muted">{lab}</small>}
        </span>
        <Link href={href(w + 1)} aria-label="Semana siguiente" className="grid h-9 w-9 place-items-center rounded-full border border-[var(--line)] text-[22px]">
          ›
        </Link>
      </div>
      {w !== 0 && (
        <Link href={href(0)} className="muted block text-center text-xs underline">
          Volver a esta semana
        </Link>
      )}
      <WeekGrid
        days={days.map((k) => {
          const p = dayParts(k);
          return { k, dow: p.dow, day: Number(p.day), today: k === today, off: !anyOn(k) };
        })}
        blocks={blocks}
        hours={hours}
        height={height}
        views={views}
        slug={slug}
        bizName={biz.name}
      />
    </div>
  );
}

/** Caja del día: lo atendido y cobrado, separado por medio de pago. */
export async function Caja({ slug, biz, supabase, d, now }: { slug: string; biz: Business; supabase: Sb; d: string; now: number }) {
  const today = dayKey(now, biz.tz);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : today;
  const from = new Date(zonedMs(day, 0, biz.tz)).toISOString();
  const to = new Date(zonedMs(day, 24 * 60, biz.tz)).toISOString();
  const { data } = await supabase
    .from("bookings")
    .select("*")
    .eq("business_id", biz.id)
    .is("hidden_at", null)
    .gte("starts_at", from)
    .lt("starts_at", to)
    .in("status", ["reservado", "completado"])
    .order("starts_at");
  const list = ((data ?? []) as Booking[]).filter((b) => !b.noshow);
  const ids = [...new Set(list.map((b) => b.order_id).filter(Boolean))] as string[];
  const { data: od } = ids.length ? await supabase.from("orders").select("*").in("id", ids) : { data: [] };
  const orderOf = new Map(((od ?? []) as Order[]).map((o) => [o.id, o]));
  const $ = (n: number) => formatPrice(Number(n), biz.currency);

  const rows = list.map((b) => {
    const o = b.order_id ? orderOf.get(b.order_id) : undefined;
    const paidOnline = o?.pay_status === "pagado" ? Number(b.due) : 0;
    return { b, medium: o?.pay ?? "local", online: paidOnline, rest: Math.max(0, Number(b.price) - Number(b.credit ?? 0) - paidOnline), done: b.status === "completado" };
  });
  const byMedium = new Map<string, number>();
  for (const r of rows) {
    if (r.online) byMedium.set(r.medium, (byMedium.get(r.medium) ?? 0) + r.online);
    if (r.done && r.rest) byMedium.set("local", (byMedium.get("local") ?? 0) + r.rest);
  }
  const cobrado = [...byMedium.values()].reduce((a, n) => a + n, 0);
  const pendiente = rows.filter((r) => !r.done).reduce((a, r) => a + r.rest, 0);
  const href = (k: string) => `/${slug}/admin/agenda?s=caja&d=${k}`;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Link href={href(shiftKey(day, -1, biz.tz))} className={navBtn}>
          ← Día anterior
        </Link>
        <b className="text-center text-sm">{day === today ? "Hoy" : longDay(day)}</b>
        <Link href={href(shiftKey(day, 1, biz.tz))} className={navBtn}>
          Siguiente →
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="card !rounded-xl border-emerald-400/40 px-2 py-3 text-center">
          <b className="block text-[22px] leading-tight text-emerald-200">{$(cobrado)}</b>
          <span className="muted text-[11.5px]">Cobrado</span>
        </div>
        <div className="card !rounded-xl border-amber-400/40 px-2 py-3 text-center">
          <b className="block text-[22px] leading-tight text-amber-300">{$(pendiente)}</b>
          <span className="muted text-[11.5px]">Falta cobrar</span>
        </div>
      </div>
      <div className="card space-y-1.5 p-4">
        <p className="eyebrow">Por medio de pago</p>
        {byMedium.size === 0 && <p className="muted text-sm">Todavía no hay cobros este día.</p>}
        {[...byMedium.entries()].map(([k, n]) => (
          <div key={k} className="flex justify-between gap-3 text-sm">
            <span>{PAY[k] ?? k}</span>
            <b>{$(n)}</b>
          </div>
        ))}
      </div>
      <div className="card divide-y divide-[var(--hair)]">
        {rows.length === 0 && <p className="muted p-4 text-sm">No hay turnos este día.</p>}
        {rows.map(({ b, done, rest, medium }) => (
          <div key={b.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
            <span className="min-w-0">
              <b className="block truncate">
                {whenShort(b.starts_at, 0, biz.tz).time.split(" a ")[0]} · {b.customer.n || "Cliente"}
              </b>
              <span className="muted block truncate text-[12.5px]">
                {b.service} · {PAY[medium] ?? medium}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <b>{$(b.price)}</b>
              <br />
              <small className={done ? "text-emerald-300" : "text-amber-300"}>{done ? "✓ Cobrado" : `Resta ${$(rest)}`}</small>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Estadísticas completas por período. */
export async function Stats({ slug, biz, supabase, p, now, owner = false }: { slug: string; biz: Business; supabase: Sb; p: number; now: number; owner?: boolean }) {
  const period = [7, 30, 90, 365].includes(p) ? p : 30;
  const since = new Date(now - period * 864e5).toISOString();
  const [{ data }, { data: staffRows }, { data: before }] = await Promise.all([
    supabase
      .from("bookings")
      .select("*")
      .eq("business_id", biz.id)
      .is("hidden_at", null)
      .gte("starts_at", since)
      .lte("starts_at", new Date(now).toISOString())
      .neq("status", "bloqueado")
      .limit(5000),
    supabase.from("staff").select("*").eq("business_id", biz.id),
    supabase.from("bookings").select("customer").eq("business_id", biz.id).is("hidden_at", null).lt("starts_at", since).neq("status", "bloqueado").limit(5000),
  ]);
  const all = (data ?? []) as Booking[];
  const staffOf = new Map(((staffRows ?? []) as Staff[]).map((x) => [x.id, x.name]));
  const key = (b: { customer: Booking["customer"] }) => (b.customer?.te ?? "").replace(/\D/g, "").slice(-10);
  const done = all.filter((b) => (b.status === "completado" || b.status === "reservado") && !b.noshow);
  const total = done.reduce((a, b) => a + Number(b.price) - Number(b.credit ?? 0), 0);
  const cancel = all.filter((b) => b.status === "cancelado").length;
  const noshow = all.filter((b) => b.noshow).length;
  const old = new Set(((before ?? []) as Pick<Booking, "customer">[]).map(key));
  const clients = new Set(done.map(key).filter(Boolean));
  const nuevas = [...clients].filter((k) => !old.has(k)).length;
  const $ = (n: number) => formatPrice(Number(n), biz.currency);
  const pct = (n: number) => (all.length ? `${Math.round((n / all.length) * 100)}%` : "0%");

  const count = (f: (b: Booking) => string, money = false) => {
    const m = new Map<string, number>();
    done.forEach((b) => m.set(f(b), (m.get(f(b)) ?? 0) + (money ? Number(b.price) : 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const DOW = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const byDow = DOW.map((l, i) => [l, done.filter((b) => new Date(zonedMs(dayKey(Date.parse(b.starts_at), biz.tz), 12 * 60, biz.tz)).getUTCDay() === i).length] as [string, number]);
  const byHour = count((b) => `${whenShort(b.starts_at, 0, biz.tz).time.slice(0, 2)} h`).sort((a, b) => a[0].localeCompare(b[0]));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-1.5">
        {[7, 30, 90, 365].map((n) => (
          <Link
            key={n}
            href={`/${slug}/admin/agenda?s=resumen&p=${n}`}
            className={`rounded-xl border px-1 py-2 text-center text-[12.5px] font-semibold ${
              n === period ? "border-transparent [background:var(--metal)] text-[#17130b]" : "border-[var(--gold-line)]"
            }`}
          >
            {n === 365 ? "1 año" : `${n} días`}
          </Link>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Kpi n={$(total)} l="Facturado" tone="text-[var(--pk)]" />
        <Kpi n={String(done.length)} l="Turnos atendidos" />
        <Kpi n={$(done.length ? total / done.length : 0)} l="Ticket promedio" />
        <Kpi n={`${clients.size}`} l={`Clientes (${nuevas} nuevos)`} />
        <Kpi n={pct(cancel)} l={`Cancelados (${cancel})`} tone="text-red-300" />
        <Kpi n={pct(noshow)} l={`No vino (${noshow})`} tone="text-red-300" />
        <Kpi n={`${clients.size ? Math.round(((clients.size - nuevas) / clients.size) * 100) : 0}%`} l="Clientes que vuelven" tone="text-emerald-300" />
        <Kpi n={$(period ? total / period : 0)} l="Promedio por día" />
      </div>
      <Bars title="Servicios más pedidos" rows={count((b) => b.service).slice(0, 8)} />
      <Bars title="Lo que más factura" rows={count((b) => b.service, true).slice(0, 8)} fmt={$} />
      <Bars title="Días con más turnos" rows={byDow} />
      <Bars title="Horarios más pedidos" rows={byHour} />
      {staffOf.size > 0 && <Bars title="Por profesional" rows={count((b) => (b.staff_id ? (staffOf.get(b.staff_id) ?? "—") : "Agenda general"), true)} fmt={$} />}
      {staffOf.size > 0 && (
        <Commissions
          slug={slug}
          owner={owner}
          fmt={$}
          rows={((staffRows ?? []) as Staff[])
            .filter((x) => x.active || done.some((b) => b.staff_id === x.id))
            .map((x) => ({
              id: x.id,
              name: x.name,
              pct: Number(x.commission ?? 0),
              total: done.filter((b) => b.staff_id === x.id).reduce((a, b) => a + Number(b.price), 0),
            }))}
        />
      )}
    </div>
  );
}

function Kpi({ n, l, tone = "" }: { n: string; l: string; tone?: string }) {
  return (
    <div className="card !rounded-xl px-2 py-3 text-center">
      <b className={`block text-[19px] leading-tight ${tone}`}>{n}</b>
      <span className="muted text-[11.5px] leading-tight">{l}</span>
    </div>
  );
}

function Bars({ title, rows, fmt }: { title: string; rows: [string, number][]; fmt?: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <div className="card space-y-2 p-4">
      <p className="eyebrow">{title}</p>
      {rows.every((r) => !r[1]) && <p className="muted text-sm">Todavía no hay datos en este período.</p>}
      {rows.some((r) => r[1]) &&
        rows.map(([label, n]) => (
          <div key={label} className="space-y-0.5 text-[13px]">
            <div className="flex justify-between gap-3">
              <span className="truncate">{label}</span>
              <b>{fmt ? fmt(n) : n}</b>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--s2)]">
              <div className="h-full rounded-full [background:var(--metal)]" style={{ width: `${(n / max) * 100}%` }} />
            </div>
          </div>
        ))}
    </div>
  );
}

/** Lista de espera: quién quiere turno si se libera algo. */
export async function Espera({ slug, biz, supabase }: { slug: string; biz: Business; supabase: Sb }) {
  const { data } = await supabase
    .from("waitlist")
    .select("*")
    .eq("business_id", biz.id)
    .neq("status", "listo")
    .order("created_at")
    .limit(200);
  const list = (data ?? []) as Waitlist[];
  const chip = "rounded-full border px-3 py-1.5 text-[12.5px] font-semibold";
  return (
    <div className="space-y-3">
      <p className="muted text-sm">
        Se anotan desde la tienda cuando no encuentran horario. Si se libera un turno, avisales por WhatsApp en orden de llegada.
      </p>
      {list.length === 0 && <p className="card p-4 text-center text-sm text-[var(--soft)]">Nadie en espera por ahora.</p>}
      {list.map((w, i) => (
        <article key={w.id} className="card space-y-2 !rounded-2xl p-3.5">
          <div className="flex items-start justify-between gap-2">
            <span>
              <b className="text-[15px]">
                {i + 1}. {w.name}
              </b>
              <span className="muted block text-[12.5px]">
                {w.service || "Cualquier servicio"} · se anotó {whenShort(w.created_at, 0, biz.tz).day}
              </span>
            </span>
            {w.status === "avisada" && <span className="shrink-0 rounded-full bg-sky-400/20 px-2.5 py-1 text-[11px] font-bold text-sky-200">Avisada</span>}
          </div>
          {w.pref && <p className="rounded-lg bg-[var(--s2)] px-2.5 py-1.5 text-[13px]">🗓️ {w.pref}</p>}
          <div className="flex flex-wrap gap-2">
            <form action={waitlistSet.bind(null, slug, w.id, "avisada")}>
              <a
                href={waLink(w.phone, clientMsg.espera({ first: w.name.split(" ")[0], biz: biz.name, service: w.service ?? "", store: `${SITE}/${biz.slug}` }))}
                target="_blank"
                rel="noopener"
                className={`${chip} inline-block border-emerald-400/45 bg-emerald-400/[.08] text-emerald-200`}
              >
                💬 Avisar que se liberó
              </a>
              <button className={`${chip} ml-2 border-sky-400/40 text-sky-200`}>Marcar avisada</button>
            </form>
            <form action={waitlistSet.bind(null, slug, w.id, "listo")}>
              <button className={`${chip} border-[var(--gold-line)] text-[var(--pk)]`}>✓ Ya reservó</button>
            </form>
            <form action={waitlistSet.bind(null, slug, w.id, "borrar")}>
              <button className={`${chip} border-red-400/45 text-red-300`}>Borrar</button>
            </form>
          </div>
        </article>
      ))}
    </div>
  );
}

/** Retoques: clientes a los que ya les toca volver según el servicio que se hicieron. */
export async function Retoques({ slug, biz, supabase, now }: { slug: string; biz: Business; supabase: Sb; now: number }) {
  const { data: its } = await supabase.from("items").select("id,name,retouch_days").eq("business_id", biz.id).not("retouch_days", "is", null);
  const items = (its ?? []) as Pick<Item, "id" | "name" | "retouch_days">[];
  if (!items.length)
    return (
      <p className="card p-4 text-sm">
        Todavía no hay servicios con retoque. En <Link href={`/${slug}/admin/catalogo`} className="brand underline">Servicios</Link>, editá uno
        (por ejemplo pestañas) y poné cada cuántos días conviene el retoque.
      </p>
    );
  const maxDays = Math.max(...items.map((i) => i.retouch_days ?? 0));
  const { data } = await supabase
    .from("bookings")
    .select("*")
    .eq("business_id", biz.id)
    .is("hidden_at", null)
    .in("item_id", items.map((i) => i.id))
    .in("status", ["completado", "reservado", "pendiente"])
    .gte("starts_at", new Date(now - (maxDays + 60) * 864e5).toISOString())
    .order("starts_at", { ascending: false })
    .limit(3000);
  const all = ((data ?? []) as Booking[]).filter((b) => !b.noshow);
  const key = (b: Booking) => `${(b.customer.te ?? "").replace(/\D/g, "").slice(-10)}|${b.item_id}`;
  const future = new Set(all.filter((b) => Date.parse(b.starts_at) > now).map(key));
  const seen = new Set<string>();
  const due: { b: Booking; days: number; late: number }[] = [];
  for (const b of all) {
    const k = key(b);
    if (Date.parse(b.starts_at) > now || seen.has(k) || future.has(k) || !b.customer.te) continue;
    seen.add(k);
    const every = items.find((i) => i.id === b.item_id)?.retouch_days ?? 0;
    const days = Math.floor((now - Date.parse(b.starts_at)) / 864e5);
    if (days >= every - 3 && days <= every + 60) due.push({ b, days, late: days - every });
  }
  due.sort((a, b) => b.late - a.late);
  return (
    <div className="space-y-3">
      <p className="muted text-sm">Clientes a los que les toca el retoque (desde 3 días antes) y todavía no reservaron.</p>
      {due.length === 0 && <p className="card p-4 text-center text-sm text-[var(--soft)]">Nadie tiene retoque pendiente ahora.</p>}
      {due.map(({ b, days, late }) => (
        <article key={b.id} className="card flex items-center justify-between gap-3 !rounded-2xl p-3.5">
          <span className="min-w-0">
            <b className="block truncate text-[15px]">{b.customer.n || "Cliente"}</b>
            <span className="muted block truncate text-[12.5px]">
              {b.service} · hace {days} días {late > 0 ? <b className="text-amber-300">({late} de atraso)</b> : null}
            </span>
          </span>
          <a
            href={waLink(
              b.customer.te,
              clientMsg.retoque({ first: (b.customer.n ?? "").split(" ")[0], biz: biz.name, service: b.service, store: `${SITE}/${biz.slug}` }),
            )}
            target="_blank"
            rel="noopener"
            className="shrink-0 rounded-full border border-violet-400/45 bg-violet-400/[.08] px-3 py-1.5 text-[12.5px] font-semibold text-violet-200"
          >
            💅 Avisar retoque
          </a>
        </article>
      ))}
    </div>
  );
}
