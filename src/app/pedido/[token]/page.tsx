import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CopyButton, ShareButton } from "@/components/copy-button";
import { IconArrow, IconBank, IconCal, IconCheck, IconCoins, IconDoc, IconHourglass, IconLock, IconPin, IconStore, IconWhatsApp } from "@/components/icons";
import { brandColor } from "@/lib/business";
import { formatPrice } from "@/lib/format";
import { whenShort } from "@/lib/slots";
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

  return (
    <div
      className={`store flex min-h-full flex-1 justify-center px-4 pb-16 ${b.brand.theme === "light" ? "light" : ""}`}
      style={{ "--brand": brandColor(b.brand.primary) } as React.CSSProperties}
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
              <span className="grid h-12 w-12 place-items-center rounded-full bg-[image:var(--gold-grad)] text-[#140f06] shadow-[0_0_16px_color-mix(in_srgb,var(--pk)_55%,transparent)]">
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
          <span className="badge inline-flex items-center gap-2 badge-gold !px-6 !py-2.5 text-lg">
            <IconDoc size={20} /> Reserva Nº #{o.no}
          </span>
        </div>

        <section className="card divide-y divide-[rgba(212,175,106,.16)]">
          {o.bookings.map((k) => {
            const w = whenShort(k.s, Math.round((Date.parse(k.e) - Date.parse(k.s)) / 60000), b.tz);
            return (
              <div key={k.s + k.service} className="flex items-center gap-3 px-4 py-2">
                <span className="ibox h-10 w-10 shrink-0 !rounded-xl">
                  <IconCal size={20} />
                </span>
                <span className="min-w-0">
                  <b className="font-head block truncate font-semibold leading-tight">{k.service}</b>
                  <span className="flex flex-wrap gap-x-2.5 text-sm tabular-nums text-[var(--soft)]">
                    <span>{w.day}</span>
                    <span>{w.time}</span>
                  </span>
                </span>
              </div>
            );
          })}
          {b.contact.address && (
            <p className="flex items-center gap-3 px-4 py-2.5">
              <IconPin className="brand shrink-0" /> {b.contact.address}
            </p>
          )}
        </section>

        {!paid && !expired && o.pay === "transfer" && (
          <section className="card divide-y divide-[rgba(212,175,106,.16)]">
            <h2 className="flex items-center gap-3 px-4 py-2.5 text-xl font-extrabold">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--line)]">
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
                <div key={k} className="flex items-center justify-between gap-3 px-4 py-1.5">
                  <span className="min-w-0 leading-tight">
                    <small className="muted block">{k}</small>
                    <b className="break-all text-lg leading-tight">{v}</b>
                  </span>
                  <CopyButton value={v!} compact />
                </div>
              ))}
            {p.instrucciones && <p className="muted p-4 text-sm">{p.instrucciones}</p>}
          </section>
        )}

        {!paid && !expired && o.pay === "mp" && p.mplink && (
          <a href={p.mplink} target="_blank" rel="noopener" className="btn btn-primary">
            Pagar {$(o.due)} con Mercado Pago <IconArrow />
          </a>
        )}

        {!paid && !expired && (
          <>
            <div className="card-soft flex items-center gap-4 px-4 py-2.5">
              <IconCoins className="muted" />
              <span className="leading-tight">
                <small className="block">Importe a pagar</small>
                <b className="block text-3xl leading-tight">{$(o.due)}</b>
              </span>
            </div>
            <p className="flex gap-2 text-sm">
              <IconHourglass size={18} className="brand shrink-0" />
              <span>
                Tenés <b>{b.hold} horas</b> para enviar el comprobante. Si no, el horario se libera para otra persona.
              </span>
            </p>
            <section className="card px-4 py-3">
              <h2 className="mb-2 flex items-center gap-3 text-lg font-extrabold">
                <IconDoc className="muted" /> ¿Qué sigue ahora?
              </h2>
              <ol className="relative space-y-2.5 before:absolute before:bottom-4 before:left-[13px] before:top-4 before:w-0.5 before:bg-[color-mix(in_srgb,var(--pk)_45%,transparent)]">
                {[
                  [<IconBank key="b" size={20} className="brand" />, o.pay === "mp" ? "Pagá con Mercado Pago el importe indicado." : "Hacé la transferencia por el importe indicado."],
                  [<IconWhatsApp key="w" size={20} />, "Enviá el comprobante por WhatsApp."],
                  [<IconCheck key="c" size={20} className="text-[var(--ok)]" />, "Cuando se acredita, tu turno queda reservado."],
                ].map(([icon, text], i) => (
                  <li key={i} className="relative flex items-center gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[image:var(--gold-grad)] text-[#140f06] text-xs font-bold shadow-[0_0_10px_color-mix(in_srgb,var(--pk)_50%,transparent)]">
                      {i + 1}
                    </span>
                    <span className="shrink-0">{icon}</span>
                    <span className="leading-snug">{text}</span>
                  </li>
                ))}
              </ol>
            </section>
          </>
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
          <section className="card space-y-2.5 px-4 py-3">
            <h2 className="text-xl font-extrabold">Sumá algo más a tu reserva</h2>
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4">
              {(more ?? []).map((i) => {
                const img = (i.media as { url: string; type: string }[]).find((m) => m.type === "image")?.url;
                const off = Number(i.old_price) > Number(i.price) ? Math.round((1 - Number(i.price) / Number(i.old_price)) * 100) : 0;
                return (
                  <Link key={i.id} href={`/${b.slug}/s/${i.id}`} className="card-soft w-40 shrink-0 overflow-hidden">
                    <div className="ph-soft grid aspect-[16/10] place-items-center">
                      {img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <span className="font-display text-3xl ph-letter">{i.name.charAt(0)}</span>
                      )}
                    </div>
                    <div className="space-y-1 px-3 pb-2.5 pt-2">
                      <b className="block truncate text-sm leading-tight">{i.name}</b>
                      <span className="text-sm">
                        {$(Number(i.price))} {off > 0 && <span className="brand">-{off}%</span>}
                      </span>
                      <span className="btn btn-primary !min-h-8 !text-sm">+ Sumar</span>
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
