import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CopyButton, ShareButton } from "@/components/copy-button";
import { IconArrow, IconBank, IconCal, IconCheck, IconCoins, IconDoc, IconHourglass, IconLock, IconPin, IconStore, IconWhatsApp } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { whenLabel } from "@/lib/slots";
import { createClient } from "@/lib/supabase/server";
import type { Brand, Contact, Payments } from "@/types/db";

export const metadata = { title: "Tu reserva" };

type View = {
  no: number;
  total: number;
  due: number;
  pay: "transfer" | "mp" | "vip";
  pay_status: "pendiente" | "pagado" | "no_pago";
  status: string;
  created_at: string;
  business: { slug: string; name: string; payments: Payments; contact: Contact; brand: Brand; currency: string; tz: string; hold: number };
  bookings: { service: string; s: string; e: string; status: string }[];
};

export default function OrderPage({ params }: PageProps<"/pedido/[token]">) {
  return (
    <Suspense fallback={<p className="p-6 text-sm opacity-60">Cargando…</p>}>
      <Order params={params} />
    </Suspense>
  );
}

const gcal = (d: string) => d.replace(/[-:]/g, "").replace(/\.\d{3}/, "");

async function Order({ params }: Pick<PageProps<"/pedido/[token]">, "params">) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("order_view", { p_token: token });
  if (!data) notFound();
  const o = data as unknown as View;
  const b = o.business;
  const $ = (n: number) => formatPrice(Number(n), b.currency);
  const p = b.payments;
  const wa = b.contact.whatsapp?.replace(/\D/g, "");
  const waText = encodeURIComponent(`Hola! Te envío el comprobante de la reserva #${o.no} (${$(o.due)}).`);
  const first = o.bookings[0];

  // Sumar algo más (como en Luciana)
  const { data: biz } = await supabase.from("businesses").select("id").eq("slug", b.slug).maybeSingle();
  const { data: more } = biz
    ? await supabase.from("items").select("id,name,price,old_price,media").eq("business_id", biz.id).eq("active", true).order("sort").limit(8)
    : { data: [] };

  const paid = o.pay_status === "pagado";
  const expired = o.pay_status === "no_pago";
  const title = paid ? "¡Turno confirmado!" : expired ? "Reserva vencida" : "¡Turno pre-reservado!";
  const sub = paid
    ? "Ya recibimos tu pago. Te esperamos."
    : expired
      ? "No registramos el pago a tiempo y el horario se liberó."
      : "Te guardamos el horario mientras se acredita el pago.";

  const calUrl = first
    ? `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`${first.service} · ${b.name}`)}&dates=${gcal(new Date(first.s).toISOString())}/${gcal(new Date(first.e).toISOString())}&location=${encodeURIComponent(b.contact.address ?? "")}`
    : null;
  const ics = first
    ? `data:text/calendar;charset=utf-8,${encodeURIComponent(
        [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "BEGIN:VEVENT",
          `DTSTART:${gcal(new Date(first.s).toISOString())}`,
          `DTEND:${gcal(new Date(first.e).toISOString())}`,
          `SUMMARY:${first.service} · ${b.name}`,
          `LOCATION:${b.contact.address ?? ""}`,
          "BEGIN:VALARM",
          "TRIGGER:-PT3H",
          "ACTION:DISPLAY",
          "END:VALARM",
          "END:VEVENT",
          "END:VCALENDAR",
        ].join("\r\n"),
      )}`
    : null;

  return (
    <div
      className={`store flex min-h-full flex-1 justify-center px-4 pb-16 ${b.brand.theme === "light" ? "light" : ""}`}
      style={{ "--brand": b.brand.primary ?? "#a855f7" } as React.CSSProperties}
    >
      <section className="w-full max-w-xl space-y-5 pt-4">
        <div className="flex items-center justify-between">
          <Link href={`/${b.slug}`} aria-label="Volver a la tienda" className="muted text-sm">
            ←
          </Link>
          {b.brand.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={b.brand.logo} alt={b.name} className="h-12 max-w-44 object-contain" />
          ) : (
            <span className="font-display text-2xl">{b.name}</span>
          )}
          <span className="muted flex items-center gap-2 text-xs leading-tight">
            <IconLock size={22} /> Compra
            <br />
            100% segura
          </span>
        </div>

        <ol className="flex justify-between text-sm font-bold">
          {["Tus datos", "Pago", "Confirmación"].map((l) => (
            <li key={l} className="flex flex-1 flex-col items-center gap-2">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-gradient-to-b from-neutral-500 to-neutral-700">
                <IconCheck size={20} />
              </span>
              {l}
            </li>
          ))}
        </ol>

        <div className="space-y-3">
          {!expired && (
            <span className="badge inline-flex items-center gap-2 border border-[var(--ok)] text-[var(--ok)]">
              <IconCheck size={16} /> Listo
            </span>
          )}
          <h1 className="font-display text-5xl">{title}</h1>
          <p>{sub}</p>
          <span className="badge inline-flex items-center gap-2 bg-gradient-to-b from-amber-300 to-amber-500 !px-6 !py-2.5 text-lg text-neutral-900">
            <IconDoc size={20} /> Reserva Nº #{o.no}
          </span>
        </div>

        <section className="card divide-y divide-white/10">
          {o.bookings.map((k) => (
            <div key={k.s + k.service} className="flex items-center gap-4 p-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-[var(--line)]">
                <IconCal />
              </span>
              <span>
                <b className="block">{k.service}</b>
                {whenLabel(k.s, Math.round((Date.parse(k.e) - Date.parse(k.s)) / 60000), b.tz)}
              </span>
            </div>
          ))}
          {b.contact.address && (
            <p className="flex items-center gap-3 p-4">
              <IconPin className="brand shrink-0" /> {b.contact.address}
            </p>
          )}
        </section>

        {!paid && !expired && o.pay === "transfer" && (
          <section className="card divide-y divide-white/10">
            <h2 className="flex items-center gap-4 p-4 text-xl font-extrabold">
              <span className="grid h-12 w-12 place-items-center rounded-2xl border border-[var(--line)]">
                <IconBank />
              </span>
              Datos para la transferencia
            </h2>
            {(
              [
                ["Titular de la cuenta", p.titular],
                ["Banco", p.banco],
                ["CBU", p.cbu],
                ["CVU", p.cvu],
                ["Alias", p.alias],
              ] as const
            )
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3 p-4">
                  <span className="min-w-0">
                    <small className="muted block">{k}</small>
                    <b className="break-all text-lg">{v}</b>
                  </span>
                  <CopyButton value={v!} />
                </div>
              ))}
            {p.instrucciones && <p className="muted p-4 text-sm">{p.instrucciones}</p>}
          </section>
        )}

        {!paid && !expired && o.pay === "mp" && p.mplink && (
          <a href={p.mplink} target="_blank" rel="noopener" className="btn !bg-[#00b1ea] text-white">
            Pagar {$(o.due)} con Mercado Pago <IconArrow />
          </a>
        )}

        {!paid && !expired && (
          <>
            <div className="card-soft flex items-center gap-4 p-4">
              <IconCoins className="muted" />
              <span>
                <small className="block">Importe a pagar</small>
                <b className="text-3xl">{$(o.due)}</b>
              </span>
            </div>
            <p className="flex gap-2 text-sm">
              <IconHourglass size={18} className="shrink-0 text-amber-300" />
              <span>
                Tenés <b>{b.hold} horas</b> para enviar el comprobante. Si no, el horario se libera para otra persona.
              </span>
            </p>
            <section className="card p-4">
              <h2 className="mb-3 flex items-center gap-3 text-lg font-extrabold">
                <IconDoc className="muted" /> ¿Qué sigue ahora?
              </h2>
              <ol className="grid grid-cols-3 divide-x divide-white/10 text-center text-sm">
                {[
                  [<IconBank key="b" className="muted" />, o.pay === "mp" ? "Pagá con Mercado Pago el importe indicado." : "Hacé la transferencia por el importe indicado."],
                  [<IconWhatsApp key="w" />, "Enviá el comprobante por WhatsApp."],
                  [<IconCheck key="c" className="muted" />, "Cuando se acredita, tu turno queda reservado."],
                ].map(([icon, text], i) => (
                  <li key={i} className="flex flex-col items-center gap-2 px-2">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-neutral-600 text-xs font-bold">{i + 1}</span>
                    {icon}
                    {text}
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}

        {first && !expired && (
          <section className="card space-y-3 p-4">
            <h2 className="flex items-center gap-3 text-lg font-extrabold">
              <IconCal className="muted" /> Agendá tu turno
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <a href={calUrl!} target="_blank" rel="noopener" className="btn btn-primary !py-2.5 !text-sm">
                Google Calendar
              </a>
              <a href={ics!} download="turno.ics" className="btn btn-outline !py-2.5 !text-sm">
                iPhone / otro calendario
              </a>
            </div>
            <p className="muted text-sm">Te avisa 3 horas antes.</p>
          </section>
        )}

        <div className="flex flex-wrap justify-center gap-3">
          {b.contact.maps && (
            <a href={b.contact.maps} target="_blank" rel="noopener" className="chip">
              Reseña en Google
            </a>
          )}
          <ShareButton url={`/${b.slug}`} title={b.name} />
        </div>

        {wa && !paid && !expired && (
          <a href={`https://wa.me/${wa}?text=${waText}`} target="_blank" rel="noopener" className="btn btn-primary">
            <IconWhatsApp /> <span className="flex-1">Enviar comprobante por WhatsApp</span> <IconArrow />
          </a>
        )}
        <Link href={`/${b.slug}`} className="btn btn-outline">
          <IconStore /> Volver a la tienda
        </Link>

        {(more ?? []).length > 0 && (
          <section className="card space-y-3 p-4">
            <h2 className="text-xl font-extrabold">Sumá algo más a tu reserva</h2>
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4">
              {(more ?? []).map((i) => {
                const img = (i.media as { url: string; type: string }[]).find((m) => m.type === "image")?.url;
                const off = Number(i.old_price) > Number(i.price) ? Math.round((1 - Number(i.price) / Number(i.old_price)) * 100) : 0;
                return (
                  <Link key={i.id} href={`/${b.slug}/s/${i.id}`} className="card-soft w-40 shrink-0 overflow-hidden">
                    <div className="aspect-square bg-black/20">
                      {img && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt="" className="h-full w-full object-cover" loading="lazy" />
                      )}
                    </div>
                    <div className="space-y-1 p-3">
                      <b className="block text-sm leading-tight">{i.name}</b>
                      <span className="text-sm">
                        {$(Number(i.price))} {off > 0 && <span className="brand">-{off}%</span>}
                      </span>
                      <span className="btn btn-primary !py-1.5 !text-sm">+ Sumar</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </section>
    </div>
  );
}
