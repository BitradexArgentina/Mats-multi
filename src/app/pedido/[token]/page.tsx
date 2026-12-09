import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CopyButton, ShareButton } from "@/components/copy-button";
import { BrandLogo } from "@/components/brand-logo";
import { ServiceArt } from "@/components/service-art";
import { IconArrow, IconBank, IconCal, IconCheck, IconCoins, IconDoc, IconHourglass, IconLock, IconPin, IconStore, IconWhatsApp } from "@/components/icons";
import { brandColor, withDemoBrand } from "@/lib/business";
import { formatPrice } from "@/lib/format";
import { nowMs, whenLabel, whenShort } from "@/lib/slots";
import { createClient } from "@/lib/supabase/server";
import type { BookingConfig, Brand, Contact, Payments } from "@/types/db";
import { MpPay } from "./mp-pay";
import { SendWa } from "./send-wa";
import { AplicarCodigo } from "./codigo";

export const metadata = { title: "Tu reserva" };

const gdate = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

type View = {
  no: number;
  total: number;
  due: number;
  pay: "transfer" | "mp" | "vip";
  pay_status: "pendiente" | "pagado" | "no_pago";
  status: string;
  created_at: string;
  discount?: number;
  code?: string | null;
  code_kind?: string | null;
  wa?: boolean;
  pay_mode?: string | null;
  cu?: { n?: string; a?: string; te?: string; em?: string; nota?: string };
  business: { slug: string; name: string; payments: Payments; contact: Contact; brand: Brand; currency: string; tz: string; hold: number; booking: BookingConfig; change_hours: number; reagendar: boolean; codes?: boolean; gcal?: boolean; self?: { on?: boolean } };
  bookings: { id: string; service: string; s: string; e: string; status: string; staff: string | null; moves: number; pro?: string | null; price?: number; due?: number }[];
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
  const logo = withDemoBrand(b.slug, b.brand ?? {}).logo;
  const $ = (n: number) => formatPrice(Number(n), b.currency);
  const p = b.payments;
  const wa = b.contact.whatsapp?.replace(/\D/g, "");
  // Mensaje de la reserva por WhatsApp, igual al de Luciana (bkMsg).
  const full = o.bookings.reduce((a, k) => a + Number(k.price ?? 0), 0);
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const vipMode = o.pay === "vip" || o.pay_mode === "vip";
  const lines = o.bookings
    .map((k) => {
      const dur = Math.round((Date.parse(k.e) - Date.parse(k.s)) / 60000);
      return `• ${k.service}${k.pro ? `\n   👩 con ${k.pro}` : ""}\n   📅 ${cap(whenLabel(k.s, dur, b.tz))}\n   💲 ${$(Number(k.price ?? 0))}`;
    })
    .join("\n");
  const disc = Number(o.discount ?? 0) > 0 && o.code ? `\n${o.code_kind === "giftcard" ? "🎁 Gift card" : "🏷️ Cupón"} ${o.code}: -${$(Number(o.discount))}` : "";
  const rest = full - Number(o.due) - Number(o.discount ?? 0);
  const pago = vipMode
    ? `⭐ Reserva sin seña\nTotal a abonar en el local: ${$(full)}`
    : `${o.pay_mode === "sena" ? `Seña (${Number(b.booking?.dep ?? 30)}%): ` : "Pago total: "}${$(o.due)} · ${o.pay === "mp" ? "Mercado Pago" : "Transferencia"}${disc}${rest > 0 ? `\nResto a abonar en el local: ${$(rest)}` : ""}`;
  const cu = o.cu ?? {};
  const waMsg = [
    `💜 *NUEVA RESERVA* · #${o.no}`,
    "━━━━━━━━━━━━━━",
    "",
    "👤 *Cliente*",
    `${cu.n ?? ""} ${cu.a ?? ""}`.trim(),
    `📞 ${cu.te ?? ""}`,
    `✉️ ${cu.em ?? ""}`,
    "",
    `📅 *Turno${o.bookings.length > 1 ? "s" : ""}*`,
    lines,
    "",
    "💳 *Pago*",
    pago,
    ...(cu.nota ? ["", `📝 ${cu.nota}`] : []),
    "",
    vipMode || o.pay_status === "pagado" ? "¡Gracias! Quedo atenta a la confirmación 😊" : "Adjunto el comprobante de pago 🧾",
  ].join("\n");

  // Sumar algo más (como en Luciana)
  const { data: biz } = await supabase.from("businesses").select("id").eq("slug", b.slug).maybeSingle();
  const { data: more } = biz
    ? await supabase.from("items").select("id,name,price,old_price,media").eq("business_id", biz.id).eq("active", true).order("sort").limit(8)
    : { data: [] };

  const { data: loy } = await supabase.rpc("loyalty_view", { p_token: token });
  const card = loy as { every: number; stamps: number; reward: string } | null;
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
      <section className="w-full max-w-xl space-y-4 pt-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <Link href={`/${b.slug}`} aria-label="Volver a la tienda" className="muted justify-self-start text-sm">
            ←
          </Link>
          {logo ? (
            <BrandLogo src={logo} alt={b.name} className="h-[68px] w-auto max-w-[48vw] sm:max-w-60" />
          ) : (
            <span className="font-display text-center text-2xl">{b.name}</span>
          )}
          <span className="muted flex items-center gap-1.5 justify-self-end text-[11px] leading-tight">
            <IconLock size={18} className="shrink-0" />
            <span className="whitespace-nowrap">
              Compra
              <br />
              100% segura
            </span>
          </span>
        </div>

        <ol className="flex justify-between text-[13px] font-medium">
          {["Tus datos", "Pago", "Confirmación"].map((l) => (
            <li key={l} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="grid h-10 w-10 place-items-center rounded-full border border-[var(--pk)] text-[var(--pk)]">
                <IconCheck size={18} />
              </span>
              {l}
            </li>
          ))}
        </ol>

        <div className="space-y-2.5 pt-2">
          <div className="flex items-center justify-between gap-3">
            {!expired ? (
              <span className="eyebrow inline-flex items-center gap-1.5">
                <IconCheck size={14} /> Listo
              </span>
            ) : (
              <span />
            )}
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--hair2)] px-2.5 py-1 text-[13px] font-medium tabular-nums">
              <IconDoc size={15} className="brand" /> Reserva Nº {o.no}
            </span>
          </div>
          <h1 className="title-grad whitespace-nowrap text-[clamp(1.9rem,9vw,2.6rem)] leading-tight">{title.replace("-", "\u2011")}</h1>
          <p className="text-[15px] leading-relaxed text-[var(--soft)]">{sub}</p>
        </div>

        <section className="card divide-y divide-[var(--hair)]">
          {o.bookings.map((k) => {
            const w = whenShort(k.s, Math.round((Date.parse(k.e) - Date.parse(k.s)) / 60000), b.tz);
            return (
              <div key={k.id ?? k.s + k.service}>
              <div className={`flex items-center gap-3 px-4 py-2 ${k.status === "cancelado" ? "opacity-50" : ""}`}>
                <span className="ibox h-10 w-10 shrink-0">
                  <IconCal size={20} />
                </span>
                <span className="min-w-0">
                  <b className="font-head block truncate font-semibold leading-tight">{k.service}</b>
                  <span className="flex flex-wrap gap-x-2.5 text-sm tabular-nums text-[var(--soft)]">
                    <span>{w.day}</span>
                    <span>{w.time}</span>
                    {k.status === "cancelado" && <span className="text-red-300">Cancelado</span>}
                    {b.gcal && k.status !== "cancelado" && !expired && (
                      <a
                        className="brand underline"
                        target="_blank"
                        rel="noopener"
                        href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`${k.service} · ${b.name}`)}&dates=${gdate(k.s)}/${gdate(k.e)}&location=${encodeURIComponent(b.contact.address ?? "")}`}
                      >
                        📅 Agendar
                      </a>
                    )}
                  </span>
                </span>
              </div>
              {!expired && (
                <Link
                  href={`/pedido/${token}/turno/${k.id}`}
                  className="mx-4 mb-2.5 flex min-h-11 items-center justify-between gap-2 rounded-xl border border-[var(--gold-line)] px-3.5 text-[14px] font-semibold text-[var(--pk)]"
                >
                  <span>
                    {k.status === "pendiente" || k.status === "reservado"
                      ? b.self?.on
                        ? "Ver mi turno · cambiar o cancelar"
                        : "Ver mi turno"
                      : "Ver mi turno"}
                  </span>
                  <IconArrow size={18} />
                </Link>
              )}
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
          <section className="card divide-y divide-[var(--hair)]">
            <h2 className="flex items-center gap-3 px-4 py-2.5 text-lg font-semibold">
              <span className="ibox h-10 w-10">
                <IconBank size={20} />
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

        {!paid && !expired && o.pay === "mp" && p.mpauto && <MpPay token={token} label={`Pagar ${$(o.due)} con Mercado Pago`} />}

        {!paid && !expired && o.pay === "mp" && !p.mpauto && p.mplink && (
          <a href={p.mplink} target="_blank" rel="noopener" className="btn btn-primary">
            Pagar {$(o.due)} con Mercado Pago <IconArrow />
          </a>
        )}

        {!paid && !expired && (
          <>
            {Number(o.discount) > 0 && (
              <p className="flex items-center justify-between rounded-xl border border-emerald-400/40 bg-emerald-400/[.06] px-4 py-2 text-sm text-emerald-200">
                <span>
                  🎟️ {o.code_kind === "giftcard" ? "Gift card" : "Cupón"} {o.code}
                </span>
                <b>-{$(Number(o.discount))}</b>
              </p>
            )}
            {b.codes && !o.code && <AplicarCodigo token={token} />}
            <div className="card-soft flex items-center gap-4 px-4 py-2.5">
              <IconCoins className="brand" />
              <span className="leading-tight">
                <small className="muted block">Importe a pagar</small>
                <b className="price block text-3xl leading-tight">{$(o.due)}</b>
              </span>
            </div>
            <p className="flex gap-2 text-sm text-[var(--soft)]">
              <IconHourglass size={18} className="brand shrink-0" />
              <span>
                Tenés <b>{b.hold} horas</b> para enviar el comprobante. Si no, el horario se libera para otra persona.
              </span>
            </p>
            <section className="card px-4 py-3">
              <h2 className="mb-2 flex items-center gap-3 text-lg font-semibold">
                <IconDoc className="brand" /> ¿Qué sigue ahora?
              </h2>
              <ol className="relative space-y-2.5 before:absolute before:bottom-4 before:left-[13px] before:top-4 before:w-px before:bg-[var(--hair2)]">
                {[
                  [<IconBank key="b" size={20} className="brand" />, o.pay === "mp" ? "Pagá con Mercado Pago el importe indicado." : "Hacé la transferencia por el importe indicado."],
                  [<IconWhatsApp key="w" size={20} />, "Enviá el comprobante por WhatsApp."],
                  [<IconCheck key="c" size={20} className="brand" />, "Cuando se acredita, tu turno queda reservado."],
                ].map(([icon, text], i) => (
                  <li key={i} className="relative flex items-center gap-3">
                    <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[var(--pk)] bg-[var(--s1)] text-xs font-semibold text-[var(--pk)]">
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

        {card && (
          <section className="card space-y-2 px-4 py-3">
            <h2 className="flex items-center justify-between gap-2 text-[15px] font-semibold">
              <span>⭐ Tu tarjeta de fidelidad</span>
              <span className="muted text-xs">
                {Math.min(card.stamps, card.every)}/{card.every}
              </span>
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: card.every }, (_, i) => (
                <span
                  key={i}
                  className={`grid h-7 w-7 place-items-center rounded-full border text-[13px] ${
                    i < card.stamps ? "border-transparent [background:var(--metal)] text-[#17130b]" : "border-[var(--hair2)] text-[var(--soft)]"
                  }`}
                >
                  {i < card.stamps ? "★" : i + 1}
                </span>
              ))}
            </div>
            <p className="muted text-[13px]">
              {card.stamps >= card.every
                ? `¡Completaste tu tarjeta! Pedí tu premio: ${card.reward}.`
                : `Cada visita suma un sello. Al completar ${card.every} te llevás ${card.reward}.`}
            </p>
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

        {wa && !expired && (!paid || !o.wa) && (
          <SendWa
            token={token}
            href={`https://wa.me/${wa}?text=${encodeURIComponent(waMsg)}`}
            label={paid || vipMode ? "Confirmar por WhatsApp" : "Enviar comprobante por WhatsApp"}
          />
        )}
        <Link href={`/${b.slug}`} className="btn btn-outline">
          <IconStore /> Volver a la tienda
        </Link>

        {(more ?? []).length > 0 && (
          <section className="card space-y-2.5 px-4 py-3">
            <h2 className="font-display text-2xl">Sumá algo más a tu reserva</h2>
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4">
              {(more ?? []).map((i) => {
                const img = (i.media as { url: string; type: string }[]).find((m) => m.type === "image")?.url;
                const off = Number(i.old_price) > Number(i.price) ? Math.round((1 - Number(i.price) / Number(i.old_price)) * 100) : 0;
                return (
                  <Link key={i.id} href={`/${b.slug}/s/${i.id}`} className="card-soft w-40 shrink-0 overflow-hidden">
                    <div className="grid aspect-[16/10] place-items-center overflow-hidden">
                      {img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <ServiceArt name={i.name} seed={i.id} className="h-full w-full" />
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
