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
        <span className="grid h-14 w-14 place-items-center rounded-2xl border border-[var(--line)]">
          <IconCal size={30} />
        </span>
        <div>
          <h1 className="text-3xl font-extrabold">Tus turnos</h1>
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
              <li key={l.k} className="card flex items-center gap-3 p-3">
                {l.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={l.image} alt="" className="h-16 w-16 rounded-xl object-cover" />
                )}
                <div className="min-w-0 flex-1">
                  <b className="block leading-tight">{l.name}</b>
                  <span className="muted text-sm">{l.s ? whenLabel(l.s, l.duration ?? 60, tz) : `Cantidad: ${l.q}`}</span>
                </div>
                <b>{formatPrice(l.price * l.q)}</b>
                <button onClick={() => remove(l.k)} className="muted p-1" aria-label={`Quitar ${l.name}`}>
                  <IconTrash size={20} />
                </button>
              </li>
            ))}
          </ul>
          <div className="card-soft flex items-center justify-between px-5 py-4">
            <b className="text-lg">Total</b>
            <b className="text-3xl">{formatPrice(total)}</b>
          </div>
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
