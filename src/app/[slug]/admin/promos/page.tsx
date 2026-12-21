import { oops } from "@/lib/oops";
import Loading from "@/app/[slug]/admin/loading";
import { NotInPlan } from "@/components/mats-wa";
import { refreshStore } from "@/lib/business";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { NoAccess, Save } from "@/components/form";
import { num, requireMember, txt } from "@/lib/admin";
import { hasFeature } from "@/lib/features";
import { formatPrice } from "@/lib/format";
import type { Coupon } from "@/types/db";
import { CouponCard } from "@/components/coupon-card";
import { SITE } from "@/lib/trial-steps";
import Link from "next/link";

export const metadata = { title: "Promos" };

const f = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";
const codeOf = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);

export default function Page({ params, searchParams }: PageProps<"/[slug]/admin/promos">) {
  return (
    <Suspense fallback={<Loading />}>
      <Promos params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function saveLoyalty(slug: string, form: FormData) {
  "use server";
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner || !hasFeature(biz, "fidelidad")) await oops("NO_AUTORIZADO");
  const { error } = await supabase
    .from("businesses")
    .update({ booking: { ...biz.booking, loyalty: { every: num(form, "every", 2, 50, 10), reward: txt(form, "reward", 80) } } })
    .eq("id", biz.id);
  if (error) await oops(error.message);
  revalidatePath(`/${slug}/admin/promos`);
  refreshStore(slug, biz.id);
}

async function addCoupon(slug: string, form: FormData) {
  "use server";
  const { biz, supabase, member, can } = await requireMember(slug);
  if (!member || !can("promos") || !hasFeature(biz, "cupones")) await oops("NO_AUTORIZADO");
  const code = codeOf(txt(form, "code", 40));
  const kind = form.get("kind") === "amt" ? "amt" : "pct";
  const until = txt(form, "until", 10);
  const max = txt(form, "max_uses", 6);
  if (code.length < 3) return;
  await supabase.from("coupons").insert({
    business_id: biz.id,
    code,
    kind,
    value: kind === "pct" ? num(form, "value", 1, 100, 10) : num(form, "value", 1, 1e9, 1000),
    max_uses: max ? num(form, "max_uses", 1, 1e6, 1) : null,
    until: /^\d{4}-\d{2}-\d{2}$/.test(until) ? until : null,
  });
  revalidatePath(`/${slug}/admin/promos`);
}

async function couponSet(slug: string, id: string, op: "toggle" | "del") {
  "use server";
  const { biz, supabase, member, can } = await requireMember(slug);
  if (!member || !can("promos")) await oops("NO_AUTORIZADO");
  if (op === "del") await supabase.from("coupons").delete().eq("id", id).eq("business_id", biz.id);
  else {
    const { data } = await supabase.from("coupons").select("active").eq("id", id).eq("business_id", biz.id).maybeSingle();
    if (data) await supabase.from("coupons").update({ active: !data.active }).eq("id", id).eq("business_id", biz.id);
  }
  revalidatePath(`/${slug}/admin/promos`);
}

async function Promos({ params, searchParams }: Pick<PageProps<"/[slug]/admin/promos">, "params" | "searchParams">) {
  const { slug } = await params;
  await searchParams;
  const { biz, supabase, member, owner, can } = await requireMember(slug);
  if (!member || !can("promos")) return <NoAccess />;
  const fid = hasFeature(biz, "fidelidad");
  const cup = hasFeature(biz, "cupones");
  const gif = hasFeature(biz, "giftcards");
  if (!fid && !cup && !gif) return <NotInPlan what="Las promos" biz={biz} />;
  const { data: cs } = cup ? await supabase.from("coupons").select("*").eq("business_id", biz.id).order("created_at", { ascending: false }) : { data: [] };
  const coupons = (cs ?? []) as Coupon[];
  const $ = (n: number) => formatPrice(Number(n), biz.currency);
  const loy = biz.booking.loyalty ?? {};
  const chip = "rounded-full border px-3 py-1 text-[12.5px] font-semibold";

  return (
    <div className="space-y-5">
      <h1 className="title-grad text-3xl">Promos</h1>

      {fid && (
        <section className="space-y-2">
          <h2 className="eyebrow">⭐ Tarjeta de fidelidad</h2>
          {owner ? (
            <form action={saveLoyalty.bind(null, slug)} className="card space-y-3 p-4">
              <p className="muted text-[13px]">
                Cada turno atendido suma un sello. El cliente ve su tarjeta en el link de su reserva, y vos la ves en su ficha, donde marcás cuando canjea el premio.
              </p>
              <div className="grid grid-cols-[6rem_1fr] gap-2 text-sm">
                <label className="space-y-1">
                  <span className="muted">Sellos</span>
                  <input type="number" name="every" min={2} max={50} defaultValue={loy.every ?? 10} className={f} />
                </label>
                <label className="space-y-1">
                  <span className="muted">Premio</span>
                  <input name="reward" maxLength={80} defaultValue={loy.reward ?? ""} placeholder="un servicio de regalo" className={f} />
                </label>
              </div>
              <Save>Guardar tarjeta</Save>
            </form>
          ) : (
            <p className="card p-4 text-sm">
              {loy.every ?? 10} sellos → {loy.reward || "un servicio de regalo"}
            </p>
          )}
        </section>
      )}

      {cup && (
        <section className="space-y-2">
          <h2 className="eyebrow">🏷️ Cupones de descuento</h2>
          <details className="card p-3.5 text-[13px] leading-relaxed">
            <summary className="cursor-pointer font-semibold">¿Cómo funcionan los cupones?</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>Creás el cupón con un código fácil (ej: VERANO10), el descuento en % o en $, y si querés un límite de usos o una fecha.</li>
              <li>Tocá <b>🎟️ Tarjeta</b>: se arma una mini tarjeta con tu logo y tus colores. La descargás con un toque o la mandás por WhatsApp escribiendo el número del cliente.</li>
              <li>El cliente entra a tu tienda, elige lo que quiere y al pagar escribe el código en <b>«¿Tenés un cupón?»</b>. El descuento se aplica solo.</li>
              <li>Acá ves cuántas veces se usó. «Pausar» lo apaga sin borrarlo.</li>
            </ol>
            <p className="muted mt-2 text-[12px]">📍 Dónde se ve: el cupón se usa en el checkout de tu tienda. La tarjeta es una imagen para mandar a tus clientes.</p>
          </details>
          <form action={addCoupon.bind(null, slug)} className="card space-y-2 p-4 text-sm">
            <div className="grid grid-cols-2 gap-2">
              <input name="code" required maxLength={20} placeholder="CÓDIGO (ej: VERANO10)" className={`${f} uppercase`} />
              <div className="grid grid-cols-[1fr_5rem] gap-2">
                <input type="number" name="value" required min={1} placeholder="Valor" className={f} />
                <select name="kind" className={f} defaultValue="pct">
                  <option value="pct">%</option>
                  <option value="amt">$</option>
                </select>
              </div>
              <input type="number" name="max_uses" min={1} placeholder="Usos máx. (vacío = sin límite)" className={f} />
              <label className="space-y-0.5">
                <span className="muted text-xs">Vence (opcional)</span>
                <input type="date" name="until" className={f} />
              </label>
            </div>
            <Save>Crear cupón</Save>
          </form>
          {coupons.map((c) => (
            <article key={c.id} className={`card flex items-center justify-between gap-3 !rounded-xl px-3.5 py-2.5 text-sm ${c.active ? "" : "opacity-50"}`}>
              <span className="min-w-0">
                <b className="font-mono tracking-wider text-[var(--pk)]">{c.code}</b>{" "}
                <b>{c.kind === "pct" ? `${c.value}%` : $(c.value)}</b>
                <span className="muted block text-[12px]">
                  Usado {c.uses}
                  {c.max_uses ? `/${c.max_uses}` : ""} {c.until ? `· vence ${c.until.split("-").reverse().join("/")}` : ""}
                </span>
              </span>
              <span className="flex shrink-0 flex-wrap justify-end gap-1.5">
                <CouponCard
                  coupon={{ code: c.code, label: c.kind === "pct" ? `${c.value}%` : $(c.value), until: c.until, max: c.max_uses }}
                  biz={biz.name}
                  logo={biz.brand.logo}
                  color={/^#[0-9a-f]{6}$/i.test(biz.brand.primary ?? "") ? biz.brand.primary! : "#d4aa55"}
                  storeUrl={`${SITE}/${slug}`}
                />
                <form action={couponSet.bind(null, slug, c.id, "toggle")}>
                  <button className={`${chip} border-[var(--gold-line)]`}>{c.active ? "Pausar" : "Activar"}</button>
                </form>
                <form action={couponSet.bind(null, slug, c.id, "del")}>
                  <button className={`${chip} border-red-400/45 text-red-300`}>Borrar</button>
                </form>
              </span>
            </article>
          ))}
        </section>
      )}

      {gif && (
        <Link href={`/${slug}/admin/giftcards`} className="card flex items-center gap-3 !rounded-xl px-4 py-3.5">
          <span className="text-2xl">🎁</span>
          <span className="min-w-0 flex-1">
            <b className="block">Gift cards</b>
            <small className="muted text-[12.5px]">Por confirmar, activas, crear, descontar y configuración</small>
          </span>
          <span className="brand">›</span>
        </Link>
      )}
    </div>
  );
}
