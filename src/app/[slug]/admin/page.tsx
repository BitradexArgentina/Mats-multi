import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getBusiness } from "@/lib/business";
import { formatPrice } from "@/lib/format";
import { whenLabel } from "@/lib/slots";
import { createClient } from "@/lib/supabase/server";
import { approveOrder, setBooking } from "./actions";

export const metadata = { title: "Panel" };

export default function AdminPage({ params }: PageProps<"/[slug]/admin">) {
  return (
    <Suspense fallback={<p className="text-sm opacity-60">Cargando panel…</p>}>
      <Admin params={params} />
    </Suspense>
  );
}

const yesterday = () => new Date(Date.now() - 864e5).toISOString();

const PAY_LABEL = { transfer: "Transferencia", mp: "Mercado Pago", vip: "VIP" } as const;
const BK_LABEL: Record<string, string> = {
  pendiente: "Pendiente de pago",
  reservado: "Confirmado",
  completado: "Completado",
  cancelado: "Cancelado",
  vencido: "Vencido",
  bloqueado: "Bloqueado",
};

async function Admin({ params }: Pick<PageProps<"/[slug]/admin">, "params">) {
  const { slug } = await params;
  const biz = await getBusiness(slug);
  const supabase = await createClient();

  const { data: claims } = await supabase.auth.getClaims();
  if (!claims) redirect(`/login?next=/${slug}/admin`);

  const { data: allowed } = await supabase.rpc("is_member", { p_business: biz.id });
  if (!allowed) {
    return (
      <section className="space-y-2">
        <h1 className="text-xl font-semibold">Sin acceso</h1>
        <p className="text-sm opacity-70">Tu cuenta no administra {biz.name}.</p>
      </section>
    );
  }

  const [{ data: orders }, { data: bookings }] = await Promise.all([
    supabase.from("orders").select("*").eq("business_id", biz.id).order("created_at", { ascending: false }).limit(50),
    supabase
      .from("bookings")
      .select("*")
      .eq("business_id", biz.id)
      .gte("ends_at", yesterday())
      .in("status", ["pendiente", "reservado", "bloqueado"])
      .order("starts_at")
      .limit(100),
  ]);
  const $ = (n: number) => formatPrice(Number(n), biz.currency);
  const pending = (orders ?? []).filter((o) => o.pay_status === "pendiente");
  const rest = (orders ?? []).filter((o) => o.pay_status !== "pendiente");

  return (
    <section className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Panel de {biz.name}</h1>
        <Link href={`/${slug}`} className="text-sm underline">
          Ver tienda
        </Link>
      </div>

      <div className="space-y-3">
        <h2 className="font-semibold">Pagos por aprobar ({pending.length})</h2>
        {pending.length === 0 && <p className="text-sm opacity-60">No hay pagos pendientes.</p>}
        {pending.map((o) => (
          <article key={o.id} className="space-y-2 rounded-xl border border-current/10 p-4">
            <div className="flex flex-wrap justify-between gap-2">
              <b>
                #{o.no} · {o.customer.n} {o.customer.a}
              </b>
              <span>
                {$(o.due)} por {PAY_LABEL[o.pay]}
              </span>
            </div>
            <p className="text-sm opacity-70">
              Tel. {o.customer.te}
              {o.customer.em ? ` · ${o.customer.em}` : ""}
              {o.customer.nota ? ` · “${o.customer.nota}”` : ""}
            </p>
            <form action={approveOrder.bind(null, slug, o.id)}>
              <button className="rounded-lg px-4 py-2 text-sm font-semibold text-black" style={{ background: "var(--brand)" }}>
                Pago recibido: confirmar turnos
              </button>
            </form>
          </article>
        ))}
      </div>

      <div className="space-y-3">
        <h2 className="font-semibold">Próximos turnos</h2>
        {(bookings ?? []).length === 0 && <p className="text-sm opacity-60">No hay turnos próximos.</p>}
        <ul className="space-y-2">
          {(bookings ?? []).map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/10 p-3 text-sm">
              <span>
                <b>{b.service}</b> · {b.customer.n ?? b.note}
                <span className="block opacity-70">
                  {whenLabel(b.starts_at, Math.round((Date.parse(b.ends_at) - Date.parse(b.starts_at)) / 60000), biz.tz)} ·{" "}
                  {BK_LABEL[b.status]}
                </span>
              </span>
              {b.status === "reservado" && (
                <span className="flex gap-2">
                  <form action={setBooking.bind(null, slug, b.id, "completado")}>
                    <button className="rounded-lg border border-current/20 px-3 py-1">Completado</button>
                  </form>
                  <form action={setBooking.bind(null, slug, b.id, "cancelado")}>
                    <button className="rounded-lg border border-current/20 px-3 py-1">Cancelar</button>
                  </form>
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-3">
        <h2 className="font-semibold">Últimos pedidos</h2>
        <ul className="space-y-1 text-sm">
          {rest.map((o) => (
            <li key={o.id} className="flex justify-between gap-2">
              <span>
                #{o.no} · {o.customer.n} {o.customer.a}
              </span>
              <span className="opacity-70">
                {$(o.total)} · {o.pay_status === "pagado" ? "Pagado" : "No pagado"}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* PENDIENTE (fase 3): Agenda, Catálogo, Equipo, Cobros y Marca editables desde acá. */}
    </section>
  );
}
