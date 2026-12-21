"use client";

import Link from "next/link";
import { createContext, useContext, useState, type ReactNode } from "react";
import { formatPrice } from "@/lib/format";

/** Mensual o anual: lo comparten el interruptor y todas las tarjetas de planes. months = meses que se pagan por un año. */
const Billing = createContext<{ year: boolean; setYear: (y: boolean) => void; months: number }>({ year: false, setYear: () => {}, months: 12 });

export function BillingProvider({ months, children }: { months: number; children: ReactNode }) {
  const [year, setYear] = useState(false);
  return <Billing value={{ year, setYear, months }}>{children}</Billing>;
}

export function BillingToggle() {
  const { year, setYear, months } = useContext(Billing);
  if (months >= 12) return null;
  const free = 12 - months;
  return (
    <div className="flex flex-col items-center gap-2.5">
      <div role="group" aria-label="Forma de pago" className={`lx-toggle ${year ? "is-year" : ""}`}>
        <button type="button" aria-pressed={!year} onClick={() => setYear(false)}>
          Mensual
        </button>
        <button type="button" aria-pressed={year} onClick={() => setYear(true)}>
          Anual
        </button>
      </div>
      <p className="text-[13.5px] text-[var(--pk)]">
        Pagando el año, {free} {free === 1 ? "mes" : "meses"} gratis
      </p>
    </div>
  );
}

/** Precio de un plan en la página de ventas: profesionales incluidos, extras y botón para contratarlo. */
export function PlanBuy({ k, price, pros, proPrice, top, trial }: { k: string; price: number; pros: number; proPrice: number; top: boolean; trial: number }) {
  const { year, months } = useContext(Billing);
  const [extra, setExtra] = useState(0);
  const total = price + extra * proPrice;
  const perMonth = year ? Math.round((total * months) / 12) : total;
  return (
    <>
      <div aria-live="polite">
        <b key={String(year)} className="price lx-swap block text-[40px] leading-none">
          {formatPrice(perMonth, "ARS")}
        </b>
        <span className="mt-1.5 block text-[13px] text-[var(--soft)]">{year ? "por mes, pagando el año" : "por mes"}</span>
        <span className="mt-1 block min-h-[36px] text-[12.5px] leading-snug text-[var(--soft)]">
          {year ? (
            <>
              Un solo pago de <b className="text-[var(--ink)]">{formatPrice(total * months, "ARS")}</b>. Ahorrás {formatPrice(total * (12 - months), "ARS")}.
            </>
          ) : (
            <>
              Equivale a <b className="text-[var(--ink)]">{formatPrice(Math.ceil(total / 30 / 10) * 10, "ARS")} por día</b>. Se paga por mes.
            </>
          )}
        </span>
      </div>
      <div className="flex min-h-[62px] items-center justify-between gap-2 rounded-2xl border border-[var(--hair)] bg-black/30 px-3 py-2 text-[14px]">
        <span>
          <b className="block font-semibold">
            {pros + extra} {pros + extra === 1 ? "profesional" : "profesionales"}
          </b>
          <small className="text-[12px] text-[var(--soft)]">
            {pros} incluido{pros === 1 ? "" : "s"}
            {proPrice > 0 ? `, extra ${formatPrice(proPrice, "ARS")} c/u` : ""}
          </small>
        </span>
        {proPrice > 0 && (
          <span className="flex shrink-0 items-center gap-1.5">
            <button type="button" aria-label="Quitar profesional" disabled={!extra} onClick={() => setExtra((n) => Math.max(0, n - 1))} className="grid h-10 w-10 place-items-center rounded-full border border-[var(--line)] text-lg disabled:opacity-30">
              −
            </button>
            <button type="button" aria-label="Sumar profesional" onClick={() => setExtra((n) => Math.min(30, n + 1))} className="grid h-10 w-10 place-items-center rounded-full border border-[var(--pk)] text-lg text-[var(--pk)]">
              +
            </button>
          </span>
        )}
      </div>
      <div className="space-y-2">
        <Link href={`/comprar?plan=${k}${extra ? `&extra=${extra}` : ""}${year ? "&anual=1" : ""}`} prefetch={false} className={`btn ${top ? "btn-primary" : "btn-outline"} !min-h-[52px] w-full !rounded-2xl text-[15px]`}>
          Contratar plan
        </Link>
        <Link href={`/empezar?plan=${k}`} prefetch={false} className="block py-1 text-center text-[13px] text-[var(--soft)] underline-offset-4 hover:underline">
          o probalo {trial} días gratis
        </Link>
      </div>
    </>
  );
}
