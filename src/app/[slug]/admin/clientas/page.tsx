import { oops } from "@/lib/oops";
import Loading from "@/app/[slug]/admin/loading";
import { NotInPlan } from "@/components/mats-wa";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { Area, NoAccess, Save } from "@/components/form";
import { requireMember, txt } from "@/lib/admin";
import { hasFeature } from "@/lib/features";
import { formatPrice } from "@/lib/format";
import { dayKey, nowMs, whenShort } from "@/lib/slots";
import { waLink } from "@/lib/whatsapp";
import { clientMsg } from "@/lib/client-msg";
import type { Booking, Business } from "@/types/db";
import { BK_LABEL } from "../turnos-data";
import { Soc } from "@/components/icons";

export const metadata = { title: "Clientes" };

export type ClientRow = {
  phone: string;
  name: string;
  email: string | null;
  visits: number;
  spent: number;
  last_at: string | null;
  next_at: string | null;
  noshows: number;
  birthday: string | null;
  notes: string;
};

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const bdayLabel = (b: string) => `${Number(b.slice(3, 5))} de ${MONTHS[Number(b.slice(0, 2)) - 1] ?? ""}`;
const key10 = (p: string | undefined | null) => (p ?? "").replace(/\D/g, "").slice(-10);

export default function Page({ params, searchParams }: PageProps<"/[slug]/admin/clientas">) {
  return (
    <Suspense fallback={<Loading />}>
      <Clientas params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function saveClient(slug: string, phone: string, form: FormData) {
  "use server";
  const { biz, supabase, member, can } = await requireMember(slug);
  if (!member || !can("clientas") || !hasFeature(biz, "clientes") || !/^\d{6,10}$/.test(phone)) await oops("NO_AUTORIZADO");
  const d = Number(form.get("bd_d"));
  const m = Number(form.get("bd_m"));
  const birthday = d >= 1 && d <= 31 && m >= 1 && m <= 12 ? `${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
  const { error } = await supabase.from("clients").upsert({
    business_id: biz.id,
    phone,
    name: txt(form, "name", 80),
    birthday,
    notes: txt(form, "notes", 2000),
    updated_at: new Date().toISOString(),
  });
  if (error) await oops(error.message);
  revalidatePath(`/${slug}/admin/clientas`);
}

async function redeem(slug: string, phone: string) {
  "use server";
  const { biz, supabase, member, can } = await requireMember(slug);
  if (!member || !can("clientas") || !hasFeature(biz, "fidelidad")) await oops("NO_AUTORIZADO");
  const { error } = await supabase.rpc("loyalty_redeem", { p_business: biz.id, p_phone: phone });
  if (error) await oops(error.message);
  revalidatePath(`/${slug}/admin/clientas`);
}

async function Clientas({
  params,
  searchParams,
}: Pick<PageProps<"/[slug]/admin/clientas">, "params" | "searchParams">) {
  const { slug } = await params;
  const sp = await searchParams;
  const { biz, supabase, member, can } = await requireMember(slug);
  if (!member || !can("clientas")) return <NoAccess />;
  if (!hasFeature(biz, "clientes"))
    return <NotInPlan what="La ficha de clientes" biz={biz} />;

  const { data } = await supabase.rpc("clients_summary", { p_business: biz.id });
  const all = (data ?? []) as ClientRow[];
  const c = typeof sp.c === "string" ? sp.c : "";
  if (c) {
    const row = all.find((r) => r.phone === c) ?? { phone: c, name: "", email: null, visits: 0, spent: 0, last_at: null, next_at: null, noshows: 0, birthday: null, notes: "" };
    return <Ficha slug={slug} biz={biz} row={row} supabase={supabase} />;
  }

  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const list = q ? all.filter((r) => r.name.toLowerCase().includes(q) || r.phone.includes(q.replace(/\D/g, "") || "~")) : all;
  const $ = (n: number) => formatPrice(Number(n), biz.currency);
  const showBday = hasFeature(biz, "cumple");
  const showNo = hasFeature(biz, "noshow");
  const now = nowMs();
  const today = dayKey(now, biz.tz).slice(5); // "MM-DD"
  const month = today.slice(0, 2);
  const bdays = all.filter((r) => r.birthday?.startsWith(month)).sort((a, b) => a.birthday!.localeCompare(b.birthday!));

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <h1 className="title-grad text-3xl">Clientes</h1>
        <span className="muted text-sm">{all.length} en total</span>
      </div>

      {showBday && (
        <section className="card space-y-2 border-pink-400/30 p-4">
          <h2 className="font-semibold">🎂 Cumpleaños de {MONTHS[Number(month) - 1]}</h2>
          {bdays.length ? (
            bdays.map((r) => (
              <div key={r.phone} className="flex items-center justify-between gap-3 text-sm">
                <span>
                  <b className={r.birthday === today ? "text-pink-300" : ""}>{r.name || r.phone}</b>{" "}
                  <span className="muted">· {r.birthday === today ? "¡hoy!" : bdayLabel(r.birthday!)}</span>
                </span>
                <a
                  href={waLink(r.phone, clientMsg.cumple({ first: r.name.split(" ")[0], biz: biz.name }))}
                  target="_blank"
                  rel="noopener"
                  className="shrink-0 rounded-full border border-pink-400/45 bg-pink-400/[.08] px-3 py-1 text-[13px] font-semibold text-pink-200"
                >
                  🎉 Saludar
                </a>
              </div>
            ))
          ) : (
            <p className="muted text-sm">Nadie cumple este mes. Cargá el cumple en la ficha de cada cliente.</p>
          )}
        </section>
      )}

      <form className="flex gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar por nombre o teléfono"
          className="min-w-0 flex-1 rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]"
        />
        <button className="btn btn-primary !w-auto px-4">Buscar</button>
      </form>

      {list.length === 0 && <p className="card p-4 text-center text-sm text-[var(--soft)]">Todavía no hay clientes. Aparecen solas cuando reservan.</p>}
      <div className="space-y-2.5">
        {list.map((r) => (
          <Link
            key={r.phone}
            href={`/${slug}/admin/clientas?c=${r.phone}`}
            className="card block space-y-1.5 !rounded-2xl p-3.5 transition hover:border-[var(--pk)]"
          >
            <div className="flex items-start justify-between gap-2">
              <b className="text-[15.5px]">{r.name || "Sin nombre"}</b>
              <span className="muted shrink-0 text-xs">Ver ficha →</span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[12px]">
              <span className="rounded-full border border-emerald-400/40 bg-emerald-400/[.08] px-2.5 py-0.5 text-emerald-200">📱 {r.phone}</span>
              <span className="rounded-full border border-sky-400/40 bg-sky-400/[.08] px-2.5 py-0.5 text-sky-200">
                {r.visits} {r.visits === 1 ? "visita" : "visitas"}
              </span>
              {r.spent > 0 && (
                <span className="rounded-full border border-[color-mix(in_srgb,var(--pk)_55%,transparent)] px-2.5 py-0.5 text-[var(--pk)]">💰 {$(r.spent)}</span>
              )}
              {r.next_at && (
                <span className="rounded-full border border-violet-400/40 bg-violet-400/[.08] px-2.5 py-0.5 text-violet-200">
                  📅 {whenShort(r.next_at, 0, biz.tz).day}
                </span>
              )}
              {showNo && r.noshows > 0 && (
                <span className="rounded-full border border-red-400/50 bg-red-500/[.1] px-2.5 py-0.5 font-semibold text-red-300">
                  🚫 No vino ×{r.noshows}
                </span>
              )}
              {showBday && r.birthday && <span className="rounded-full border border-pink-400/40 px-2.5 py-0.5 text-pink-200">🎂 {bdayLabel(r.birthday)}</span>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

async function Ficha({
  slug,
  biz,
  row,
  supabase,
}: {
  slug: string;
  biz: Business;
  row: ClientRow;
  supabase: Awaited<ReturnType<typeof requireMember>>["supabase"];
}) {
  const { data } = await supabase
    .from("bookings")
    .select("*")
    .eq("business_id", biz.id)
    .is("hidden_at", null)
    .neq("status", "bloqueado")
    .ilike("customer->>te", `%${row.phone.slice(-6)}%`)
    .order("starts_at", { ascending: false })
    .limit(200);
  const hist = ((data ?? []) as Booking[]).filter((b) => key10(b.customer.te) === row.phone);
  const $ = (n: number) => formatPrice(Number(n), biz.currency);
  const [bm, bd] = row.birthday ? row.birthday.split("-").map(Number) : [0, 0];
  const showNo = hasFeature(biz, "noshow");
  const fid = hasFeature(biz, "fidelidad");
  const { data: cl } = fid ? await supabase.from("clients").select("redeemed").eq("business_id", biz.id).eq("phone", row.phone).maybeSingle() : { data: null };
  const every = Math.min(50, Math.max(2, Number(biz.booking.loyalty?.every ?? 10)));
  const stamps = Math.max(0, row.visits - Number(cl?.redeemed ?? 0) * every);

  return (
    <div className="space-y-4">
      <Link href={`/${slug}/admin/clientas`} className="muted text-sm">
        ← Todos los clientes
      </Link>
      <h1 className="title-grad text-3xl">{row.name || "Cliente"}</h1>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Tile n={String(row.visits)} l="Visitas" />
        <Tile n={$(row.spent)} l="Gastó" />
        <Tile n={showNo ? String(row.noshows) : "—"} l="No vino" red={row.noshows > 0} />
      </div>
      <div className="flex flex-wrap gap-2">
        <a
          href={waLink(row.phone, clientMsg.hola({ first: row.name.split(" ")[0], biz: biz.name }))}
          target="_blank"
          rel="noopener"
          className="rounded-full border border-emerald-400/45 bg-emerald-400/[.08] px-3.5 py-1.5 text-[13px] font-semibold text-emerald-200"
        >
          <Soc k="wa" size={18} className="mr-1" /> WhatsApp
        </a>
        <a href={`tel:${row.phone}`} className="rounded-full border border-[var(--hair2)] px-3.5 py-1.5 text-[13px] font-semibold">
          📱 {row.phone}
        </a>
        {row.email && (
          <a href={`mailto:${row.email}`} className="rounded-full border border-[var(--hair2)] px-3.5 py-1.5 text-[13px] font-semibold">
            ✉️ {row.email}
          </a>
        )}
      </div>

      {fid && (
        <section className="card space-y-2 p-4">
          <h2 className="flex items-center justify-between text-sm font-semibold">
            <span>⭐ Tarjeta de fidelidad</span>
            <span className="muted text-xs">
              {Math.min(stamps, every)}/{every}
            </span>
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: every }, (_, i) => (
              <span
                key={i}
                className={`grid h-7 w-7 place-items-center rounded-full border text-[13px] ${
                  i < stamps ? "border-transparent [background:var(--metal)] text-[#17130b]" : "border-[var(--hair2)] text-[var(--soft)]"
                }`}
              >
                {i < stamps ? "★" : i + 1}
              </span>
            ))}
          </div>
          {stamps >= every && (
            <form action={redeem.bind(null, slug, row.phone)}>
              <button className="btn btn-primary !min-h-10">🎁 Canjeó el premio: {biz.booking.loyalty?.reward || "servicio de regalo"}</button>
            </form>
          )}
        </section>
      )}

      <form action={saveClient.bind(null, slug, row.phone)} className="card space-y-3 p-4">
        <h2 className="eyebrow">Ficha</h2>
        <label className="block space-y-1 text-sm">
          <span className="muted">Nombre</span>
          <input name="name" maxLength={80} defaultValue={row.name} className="w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]" />
        </label>
        {hasFeature(biz, "cumple") && (
          <div className="space-y-1 text-sm">
            <span className="muted">🎂 Cumpleaños</span>
            <div className="grid grid-cols-2 gap-2">
              <select name="bd_d" defaultValue={bd || ""} className="rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]">
                <option value="">Día</option>
                {Array.from({ length: 31 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>
              <select name="bd_m" defaultValue={bm || ""} className="rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]">
                <option value="">Mes</option>
                {MONTHS.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
        <Area label="Notas (alergias, preferencias, fórmulas…)" name="notes" defaultValue={row.notes} />
        <Save>Guardar ficha</Save>
      </form>

      <section className="space-y-2">
        <h2 className="eyebrow">Historial</h2>
        {hist.length === 0 && <p className="card p-4 text-sm text-[var(--soft)]">Sin turnos todavía.</p>}
        {hist.map((b) => {
          const w = whenShort(b.starts_at, Math.round((Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 60000), biz.tz);
          return (
            <div key={b.id} className="card flex items-center justify-between gap-3 !rounded-xl px-3.5 py-2.5 text-sm">
              <span className="min-w-0">
                <b className="block truncate">{b.service}</b>
                <span className="muted text-[12.5px]">
                  {w.day} · {w.time}
                </span>
              </span>
              <span className="shrink-0 text-right text-[12px]">
                {showNo && b.noshow ? <b className="text-red-300">🚫 No vino</b> : <span className="muted">{BK_LABEL[b.status] ?? b.status}</span>}
                <br />
                {$(b.price)}
              </span>
            </div>
          );
        })}
      </section>
    </div>
  );
}

function Tile({ n, l, red }: { n: string; l: string; red?: boolean }) {
  return (
    <div className={`card !rounded-xl px-2 py-3 ${red ? "border-red-400/50" : ""}`}>
      <b className={`block text-lg leading-tight ${red ? "text-red-300" : ""}`}>{n}</b>
      <small className="muted">{l}</small>
    </div>
  );
}
