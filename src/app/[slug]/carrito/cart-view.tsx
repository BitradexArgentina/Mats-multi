"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCart } from "@/components/cart";
import { formatPrice } from "@/lib/format";
import { whenLabel } from "@/lib/slots";

export function CartView() {
  const { slug } = useParams<{ slug: string }>();
  const { lines, ready, remove, tz } = useCart();
  if (!ready) return null;

  const total = lines.reduce((a, l) => a + l.price * l.q, 0);

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Tu carrito</h1>
      {lines.length === 0 ? (
        <div className="space-y-3">
          <p className="opacity-70">Todavía no elegiste ningún servicio.</p>
          <Link href={`/${slug}`} className="inline-block rounded-xl border border-current/20 px-4 py-2">
            Ver servicios
          </Link>
        </div>
      ) : (
        <>
          <ul className="space-y-3">
            {lines.map((l) => (
              <li key={l.k} className="flex items-center gap-3 rounded-xl border border-current/10 p-3">
                {l.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={l.image} alt="" className="h-14 w-14 rounded-lg object-cover" />
                )}
                <div className="flex-1">
                  <b>{l.name}</b>
                  <p className="text-sm opacity-70">
                    {l.s ? whenLabel(l.s, l.duration ?? 60, tz) : `Cantidad: ${l.q}`}
                  </p>
                </div>
                <b>{formatPrice(l.price * l.q)}</b>
                <button onClick={() => remove(l.k)} className="text-sm opacity-60" aria-label={`Quitar ${l.name}`}>
                  Quitar
                </button>
              </li>
            ))}
          </ul>
          <div className="flex justify-between border-t border-current/10 pt-3 text-lg">
            <span>Total</span>
            <b>{formatPrice(total)}</b>
          </div>
          <Link
            href={`/${slug}/checkout`}
            className="block rounded-xl p-3 text-center font-semibold text-black"
            style={{ background: "var(--brand)" }}
          >
            Continuar con la reserva
          </Link>
          <Link href={`/${slug}`} className="block rounded-xl border border-current/20 p-3 text-center">
            Agregar otro servicio
          </Link>
        </>
      )}
    </section>
  );
}

