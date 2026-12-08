"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCart } from "@/components/cart";
import { IconArrow, IconCal, IconStore } from "@/components/icons";
import { LineItem } from "@/components/line-item";
import { formatPrice } from "@/lib/format";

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
          <ul className="space-y-2.5">
            {lines.map((l, n) => (
              <LineItem key={l.k} line={l} n={n} tz={tz} label={lines.slice(0, n + 1).filter((x) => x.kind === "service").length} onRemove={() => remove(l.k)} />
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
