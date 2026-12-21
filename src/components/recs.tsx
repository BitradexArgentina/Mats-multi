"use client";

import { useEffect, useState } from "react";
import { useCart } from "@/components/cart";
import { AddProduct, Turnero, type Pro } from "@/components/turnero";
import { IconCheck, IconPlus } from "@/components/icons";
import { ServiceArt } from "@/components/service-art";
import { formatDuration, formatPrice } from "@/lib/format";
import type { BookingConfig, StaffHours } from "@/types/db";

export type Rec = {
  id: string;
  kind: "service" | "product";
  name: string;
  category: string;
  price: number;
  duration: number | null;
  depositPct: number | null;
  image?: string;
  staff?: string | null;
  pros?: Pro[];
  hours?: StaffHours | null;
  stock?: number | null;
};

/** «¿Querés sumar algo más?»: servicios y productos recomendados que se agregan sin salir de la compra.
 *  Servicio → elegís día y horario ahí mismo. Producto → elegís cantidad. Todo vuelve al pago con los datos intactos. */
export function Recs({ slug, tz, config, currency, recs, whatsapp, booking, after, title = "✨ ¿Querés sumar algo más?" }: { slug: string; tz: string; config: BookingConfig; currency: string; recs: Rec[]; whatsapp?: string; booking: boolean; after?: boolean; title?: string }) {
  const { lines } = useCart();
  const [open, setOpen] = useState<Rec | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const list = recs.filter((r) => (r.kind === "service" ? booking && r.duration : true) && !lines.some((l) => l.id === r.id)).slice(0, 8);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!list.length && !done) return null;
  const $ = (n: number) => formatPrice(n, currency);

  return (
    <section className="card space-y-2 !rounded-xl px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-head text-[15px] font-semibold">{title}</h2>
        <span className="muted text-[12px]">{after ? "Elegís y pagás en 1 paso" : "Se agrega a esta compra"}</span>
      </div>
      {done && (
        <p className="flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1.5 text-[13px] text-emerald-200">
          <IconCheck size={16} /> Listo: sumamos «{done}». {after ? "Tus datos ya quedan cargados." : "Ya figura en tu resumen."}
        </p>
      )}
      {after && lines.length > 0 && (
        <a href={`/${slug}/checkout`} className="btn btn-primary !min-h-11">
          Finalizar compra ({lines.length} {lines.length === 1 ? "cosa" : "cosas"}) →
        </a>
      )}
      {list.length > 0 && (
        <div className="no-scrollbar -mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1">
          {list.map((r) => (
            <button key={r.id} type="button" onClick={() => setOpen(r)} className="w-[132px] shrink-0 snap-start overflow-hidden rounded-xl border border-[var(--hair)] bg-[var(--s1)] text-left">
              <span className="relative block aspect-square w-full overflow-hidden">
                {r.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.image} alt="" loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <ServiceArt name={r.name} category={r.category} seed={r.id} className="h-full w-full" />
                )}
                <span className="absolute bottom-1.5 right-1.5 grid h-7 w-7 place-items-center rounded-full bg-[var(--metal)] text-[#17130b] shadow">
                  <IconPlus size={16} />
                </span>
              </span>
              <span className="block space-y-0.5 px-2 py-1.5">
                <b className="line-clamp-2 block text-[12.5px] leading-tight">{r.name}</b>
                <span className="brand block text-[12.5px] font-semibold">{$(r.price)}</span>
                <small className="muted block text-[11px]">{r.kind === "service" ? `Elegís día y hora${r.duration ? ` · ${formatDuration(r.duration)}` : ""}` : "Producto"}</small>
              </span>
            </button>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 sm:items-center" onClick={(e) => e.target === e.currentTarget && setOpen(null)}>
          <div className="store max-h-[92vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl border border-[var(--gold-line)] bg-[var(--bg)] p-4 pb-[calc(16px+env(safe-area-inset-bottom))] sm:rounded-3xl">
            <div className="flex items-start gap-3">
              <span className="min-w-0 flex-1">
                <b className="font-display block text-[22px] leading-tight">{open.name}</b>
                <span className="brand text-[15px] font-semibold">{$(open.price)}</span>
                {open.duration ? <span className="muted text-[13px]"> · {formatDuration(open.duration)}</span> : null}
              </span>
              <button type="button" onClick={() => setOpen(null)} aria-label="Cerrar" className="grid h-9 w-9 place-items-center rounded-full border border-[var(--hair)] text-lg">
                ✕
              </button>
            </div>
            {open.kind === "service" ? (
              <Turnero
                slug={slug}
                tz={tz}
                config={config}
                whatsapp={whatsapp}
                item={{ id: open.id, name: open.name, price: open.price, duration: open.duration ?? 30, depositPct: open.depositPct, image: open.image, staff: open.staff ?? null, hours: open.hours ?? null, pros: open.pros }}
                onAdded={() => {
                  setDone(open.name);
                  setOpen(null);
                }}
              />
            ) : (
              <AddProduct
                slug={slug}
                item={{ id: open.id, name: open.name, price: open.price, image: open.image }}
                max={open.stock ?? 20}
                onAdded={() => {
                  setDone(open.name);
                  setOpen(null);
                }}
              />
            )}
          </div>
        </div>
      )}
    </section>
  );
}
