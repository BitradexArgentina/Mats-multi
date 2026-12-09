import Loading from "@/app/[slug]/admin/loading";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { MatsBrand } from "@/components/mats-brand";
import { PushButton } from "@/components/push-button";
import { hasFeature } from "@/lib/features";
import { getBusiness } from "@/lib/business";
import { formatPrice } from "@/lib/format";
import { dayKey, nowMs } from "@/lib/slots";
import { createClient } from "@/lib/supabase/server";
import type { Booking, Order } from "@/types/db";
import { approveOrder } from "./actions";
import { BookingList } from "./booking-card";
import { bookingViews } from "./turnos-data";
import { FraseDelDia, Musica, Soporte } from "./panel-extras";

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
  const [{ data: allowed }, { data: master }, { data: orders }, { data: bookings }, { data: cfg }] = await Promise.all([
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
  ]);
  if (!allowed) {
    return (
      <section className="space-y-2">
        <h1 className="title-grad text-3xl">Sin acceso</h1>
        <p className="muted text-sm">Tu cuenta no administra {biz.name}.</p>
      </section>
    );
  }

  const $ = (n: number) => formatPrice(Number(n), biz.currency);
  const all = (bookings ?? []) as Booking[];
  const today = dayKey(now, biz.tz);
  const toConfirm = all.filter((b) => b.status === "pendiente");
  const todays = all.filter((b) => b.status === "reservado" && dayKey(Date.parse(b.starts_at), biz.tz) === today);
  const views = await bookingViews(supabase, biz, [...toConfirm, ...todays]);
  const confirmViews = views.slice(0, toConfirm.length);
  const todayViews = views.slice(toConfirm.length);
  const pending = ((orders ?? []) as Order[]).filter((o) => o.pay_status === "pendiente");
  const rest = ((orders ?? []) as Order[]).filter((o) => o.pay_status !== "pendiente").slice(0, 10);
  const news = pending.length;
  const email = String(claims.claims.email ?? "");

  return (
    <section className="space-y-5">
      {/* Bienvenida como el panel de Luciana */}
      <div className="card relative space-y-4 overflow-hidden px-4 pb-5 pt-6 text-center">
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
          {hasFeature(biz, "push") && <PushButton />}
          <Link href={`/${slug}`} className="chip !h-10 gap-2">
            🏪 Ver tienda
          </Link>
        </div>
      </div>

      {hasFeature(biz, "frases") && <FraseDelDia dayKey={today} />}
      {hasFeature(biz, "musica") && <Musica url={biz.panel?.music} slug={slug} />}
      {hasFeature(biz, "soporte") && <Soporte phone={cfg?.support_wa ?? ""} biz={biz.name} />}

      <div className="grid grid-cols-3 gap-2">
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

      <div className="card space-y-3 p-4">
        <div className="flex items-center gap-2">
          <span className={`h-3 w-3 rounded-full ${news ? "bg-red-500 shadow-[0_0_0_4px_rgba(239,68,68,.2)]" : "bg-emerald-400"}`} />
          <h2 className="font-head text-[20px] font-bold">Novedades ({news})</h2>
        </div>
        {news === 0 && <p className="muted text-sm">Todo al día. Cuando entre una reserva nueva te aparece acá.</p>}
        {pending.map((o) => (
          <article key={o.id} className="space-y-2 rounded-xl border border-amber-400/35 bg-amber-400/[.05] p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <b className="text-[15px]">
                🧾 Pago por revisar · #{o.no}
                <span className="block text-[13.5px] font-normal text-[var(--soft)]">
                  {o.customer.n} {o.customer.a} · {$(o.due)} por {PAY_LABEL[o.pay]}
                </span>
              </b>
            </div>
            {o.customer.nota && <p className="muted text-xs">“{o.customer.nota}”</p>}
            <form action={approveOrder.bind(null, slug, o.id)}>
              <button className="flex min-h-10 w-full items-center justify-center rounded-full border border-transparent bg-emerald-500 px-4 text-[13.5px] font-semibold text-[#06130c]">
                ✅ Pago recibido: confirmar turnos
              </button>
            </form>
          </article>
        ))}
      </div>

      {confirmViews.length > 0 && (
        <div className="space-y-3">
          <h2 className="title-grad text-[26px] leading-none">Por confirmar</h2>
          <BookingList items={confirmViews} slug={slug} bizName={biz.name} empty="" />
        </div>
      )}

      <div className="space-y-3">
        <h2 className="title-grad text-[26px] leading-none">Turnos de hoy</h2>
        <BookingList items={todayViews} slug={slug} bizName={biz.name} empty="Hoy no tenés turnos reservados." />
        <Link href={`/${slug}/admin/agenda`} className="btn btn-outline">
          📅 Ver toda la agenda
        </Link>
      </div>

      {rest.length > 0 && (
        <div className="space-y-2">
          <h2 className="eyebrow">Últimos pedidos</h2>
          <ul className="card divide-y divide-[var(--hair)] px-3 text-sm">
            {rest.map((o) => (
              <li key={o.id} className="flex justify-between gap-2 py-2">
                <span>
                  #{o.no} · {o.customer.n} {o.customer.a}
                </span>
                <span className={o.pay_status === "pagado" ? "text-emerald-300" : "text-red-300"}>
                  {$(o.total)} · {o.pay_status === "pagado" ? "Pagado" : "No pagado"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
