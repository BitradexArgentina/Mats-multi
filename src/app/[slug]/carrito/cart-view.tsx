"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCart } from "@/components/cart";
import { IconArrow, IconCal, IconStore, IconTrash } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { whenLabel } from "@/lib/slots";

export function CartView() {
  const { slug } = useParams<{ slug: string }>();
  const { lines, ready, remove, tz } = useCart();
  if (!ready) return null;

  const total = lines.reduce((a, l) => a + l.price * l.q, 0);

  return (
    <section className="space-y-5 pt-4">
      <div className="flex items-center gap-4">
        <span className="ibox h-14 w-14 shrink-0">
          <IconCal size={28} />
        </span>
        <div>
          <h1 className="font-head text-[26px] font-bold leading-tight tracking-[-.01em]">Tus turnos</h1>
          <p className="muted">Revisá los servicios y horarios elegidos.</p>
        </div>
      </div>
      {lines.length === 0 ? (
        <>
          <p className="card p-6 text-center">Todavía no elegiste ningún turno.</p>
          <Link href={`/${slug}`} className="btn btn-outline">
            <IconStore /> Ver servicios
          </Link>
        </>
      ) : (
        <>
          <ul className="space-y-3">
            {lines.map((l) => (
              <li key={l.k} className="flex items-center gap-2.5 rounded-[14px] border border-[color-mix(in_srgb,var(--pk)_56%,transparent)] bg-white/5 px-2.5 py-2">
                {l.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={l.image} alt="" className="h-11 w-11 rounded-[9px] object-cover" />
                ) : (
                  <span className="ph-soft font-display grid h-11 w-11 rounded-[9px] shrink-0 place-items-center text-xl text-[#6d1fa8]">{l.name.charAt(0)}</span>
                )}
                <div className="min-w-0 flex-1">
                  <b className="font-head block text-[13px] font-semibold leading-tight text-[var(--pk-l)]">{l.name}</b>
                  <span className="text-[13px] text-white/90">{l.s ? whenLabel(l.s, l.duration ?? 60, tz) : `Cantidad: ${l.q}`}</span>
                </div>
                <b className="font-head text-sm text-[var(--pk-l)]">{formatPrice(l.price * l.q)}</b>
                <button onClick={() => remove(l.k)} className="muted p-1" aria-label={`Quitar ${l.name}`}>
                  <IconTrash size={20} />
                </button>
              </li>
            ))}
          </ul>
          <div className="tot">
            <span className="flex items-center gap-2"><IconCal size={20} /> Total de servicios</span>
            <b>{formatPrice(total)}</b>
          </div>
          {lines.some((l) => l.s) && <p className="muted -mt-2 px-1 text-[12.5px]">En el próximo paso elegís pagar la seña o el total.</p>}
          <Link href={`/${slug}/checkout`} className="btn btn-primary">
            Continuar con la reserva <IconArrow />
          </Link>
          <Link href={`/${slug}`} className="btn btn-outline">
            <IconStore /> Agregar otro servicio
          </Link>
        </>
      )}
    </section>
  );
}
