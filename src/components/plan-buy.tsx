"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPrice } from "@/lib/format";

/** Precio de un plan en la página de ventas: profesionales incluidos, extras y botón para contratarlo. */
export function PlanBuy({ k, price, pros, proPrice, top, trial }: { k: string; price: number; pros: number; proPrice: number; top: boolean; trial: number }) {
  const [extra, setExtra] = useState(0);
  const total = price + extra * proPrice;
  return (
    <>
      <div>
        <b className="price block text-[40px] leading-none">{formatPrice(total, "ARS")}</b>
        <span className="mt-1 block text-[13px] text-[var(--soft)]">por mes</span>
        <span className="mt-1.5 inline-block rounded-full border border-[var(--gold-soft)] px-2.5 py-0.5 text-[11.5px] text-[var(--soft)]">
          Equivale a <b className="text-[var(--ink)]">{formatPrice(Math.ceil(total / 30 / 10) * 10, "ARS")} por día</b> · se paga por mes
        </span>
      </div>
      <div className="rounded-2xl border border-[var(--hair)] bg-black/30 p-3 text-[14px]">
        <div className="flex items-center justify-between gap-2">
          <span>
            <b className="block font-semibold">
              {pros + extra} {pros + extra === 1 ? "profesional" : "profesionales"}
            </b>
            <small className="text-[12px] text-[var(--soft)]">
              {pros} incluido{pros === 1 ? "" : "s"}
              {proPrice > 0 ? ` · extra ${formatPrice(proPrice, "ARS")} c/u` : ""}
            </small>
          </span>
          {proPrice > 0 && (
            <span className="flex items-center gap-1.5">
              <button type="button" aria-label="Quitar profesional" disabled={!extra} onClick={() => setExtra((n) => Math.max(0, n - 1))} className="grid h-9 w-9 place-items-center rounded-full border border-[var(--line)] text-lg disabled:opacity-30">
                −
              </button>
              <button type="button" aria-label="Sumar profesional" onClick={() => setExtra((n) => Math.min(30, n + 1))} className="grid h-9 w-9 place-items-center rounded-full border border-[var(--pk)] text-lg text-[var(--pk)]">
                +
              </button>
            </span>
          )}
        </div>
      </div>
      <div className="space-y-2">
        <Link href={`/comprar?plan=${k}${extra ? `&extra=${extra}` : ""}`} className={`btn ${top ? "btn-primary" : "btn-outline"} !min-h-[52px] w-full !rounded-2xl text-[15px]`}>
          Contratar plan
        </Link>
        <Link href={`/empezar?plan=${k}`} className="block text-center text-[13px] text-[var(--soft)] underline-offset-4 hover:underline">
          o probalo {trial} días gratis
        </Link>
      </div>
    </>
  );
}
