"use client";

import { useState } from "react";

export type WzStaff = { id: string; name: string };
export type WzItem = { id: string; name: string; kind: "service" | "product"; price: number; old_price: number; duration_min: number | null; staff: string[] };

const field = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";
const money = (n: number) => `$${n.toLocaleString("es-AR")}`;
/** Precio anterior sugerido: hasta 30% más (redondeado hacia abajo a $100, así nunca pasa del 30%). */
export const suggestOld = (p: number) => (p >= 1000 ? Math.floor((p * 1.3) / 100) * 100 : Math.floor(p * 1.3));
const digits = (v: string) => Math.max(0, Math.round(Number(v.replace(/\D/g, "")) || 0));

/**
 * Un renglón del paso «Tus precios»: tipo (servicio o producto), nombre, precio, precio anterior sugerido,
 * duración y quién lo hace. `p` es el prefijo de los campos (id del servicio o «n0», «n1»… para los nuevos).
 */
export function PriceRow({ p, item, staff, isNew = false }: { p: string; item?: WzItem; staff: WzStaff[]; isNew?: boolean }) {
  const [kind, setKind] = useState<"service" | "product">(item?.kind ?? "service");
  const [price, setPrice] = useState(item?.price ? String(item.price) : "");
  const [old, setOld] = useState(item?.old_price ? String(item.old_price) : "");
  const [hide, setHide] = useState(false);
  const pr = digits(price);
  const sug = suggestOld(pr);
  const od = digits(old);
  const showTip = pr > 0 && !od;
  const pct = pr > 0 && od > pr ? Math.round(((od - pr) / od) * 100) : 0;
  return (
    <div className={`space-y-2 p-3 ${hide ? "opacity-50" : ""}`}>
      {!isNew && <input type="hidden" name="id" value={p} />}
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <input name={`name_${p}`} defaultValue={item?.name ?? ""} maxLength={80} placeholder={isNew ? "Nombre (ej.: Corte y peinado)" : "Nombre"} aria-label="Nombre" className={field} />
        <select name={`kind_${p}`} value={kind} onChange={(e) => setKind(e.target.value === "product" ? "product" : "service")} aria-label="Tipo" className={`${field} !w-auto`}>
          <option value="service">Servicio (con turno)</option>
          <option value="product">Producto (se compra)</option>
        </select>
      </div>
      <div className={`grid gap-2 ${kind === "service" ? "grid-cols-3" : "grid-cols-2"}`}>
        <label className="relative block">
          <span className="mb-0.5 block text-[11px] text-[var(--soft)]">Precio</span>
          <span className="pointer-events-none absolute bottom-3 left-2.5 text-[var(--soft)]">$</span>
          <input name={`price_${p}`} value={price} onChange={(e) => setPrice(e.target.value)} inputMode="numeric" aria-label="Precio" className={`${field} pl-6`} />
        </label>
        <label className="relative block">
          <span className="mb-0.5 block text-[11px] text-[var(--soft)]">Precio anterior (opcional)</span>
          <span className="pointer-events-none absolute bottom-3 left-2.5 text-[var(--soft)]">$</span>
          <input name={`old_${p}`} value={old} onChange={(e) => setOld(e.target.value)} inputMode="numeric" aria-label="Precio anterior" className={`${field} pl-6`} />
        </label>
        {kind === "service" && (
          <label className="relative block">
            <span className="mb-0.5 block text-[11px] text-[var(--soft)]">Duración</span>
            <input name={`dur_${p}`} type="number" min={5} max={600} step={5} defaultValue={item?.duration_min ?? 60} aria-label="Minutos" className={`${field} pr-9`} />
            <span className="pointer-events-none absolute bottom-3 right-2.5 text-[12px] text-[var(--soft)]">min</span>
          </label>
        )}
      </div>
      {showTip && sug > pr && (
        <p className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--gold-line)] bg-[color-mix(in_srgb,var(--pk)_8%,transparent)] px-2.5 py-2 text-[12.5px]">
          <span className="min-w-0 flex-1">💡 Sugerencia: mostrá un precio anterior de <b>{money(sug)}</b> (hasta 30% más) para que tu cliente vea que ahorra. Es opcional.</span>
          <button type="button" onClick={() => setOld(String(sug))} className="chip !h-8 !px-3 text-[12px] text-[var(--pk)]">
            Usar {money(sug)}
          </button>
        </p>
      )}
      {pct > 0 && (
        <p className="text-[12px] text-emerald-300">
          ✓ Tu cliente ve <s className="text-[var(--soft)]">{money(od)}</s> <b>{money(pr)}</b> · ahorra {pct}%
          {od > Math.floor(pr * 1.3) ? " (más del 30%: revisá que sea real)" : ""}
        </p>
      )}
      {kind === "service" && staff.length > 1 && (
        <div className="space-y-1">
          <span className="block text-[11.5px] text-[var(--soft)]">¿Quién lo hace? (podés marcar a varios: tu cliente elige con quién)</span>
          <div className="flex flex-wrap gap-1.5">
            {staff.map((s, i) => (
              <label key={s.id} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--hair)] px-2.5 py-1.5 text-[12.5px] has-[:checked]:border-[var(--pk)] has-[:checked]:text-[var(--pk)]">
                <input type="checkbox" name={`who_${p}`} value={s.id} defaultChecked={item ? item.staff.includes(s.id) : i === 0} className="h-4 w-4 accent-[var(--pk)]" />
                {s.name}
              </label>
            ))}
          </div>
        </div>
      )}
      {!isNew && (
        <label className="flex items-center gap-2 text-[12.5px] text-[var(--soft)]">
          <input type="checkbox" name={`hide_${p}`} checked={hide} onChange={(e) => setHide(e.target.checked)} className="h-4 w-4 accent-[var(--pk)]" /> Ocultar (no lo hago o no lo vendo)
        </label>
      )}
    </div>
  );
}

/** Renglones vacíos para sumar servicios o productos nuevos (hasta lo que permite el plan). */
export function NewRows({ staff, room }: { staff: WzStaff[]; room: number }) {
  const [n, setN] = useState(0);
  const max = Math.min(20, room);
  return (
    <div className="space-y-2">
      {n > 0 && (
        <div className="card divide-y divide-[var(--hair)] p-0">
          {Array.from({ length: n }, (_, i) => (
            <PriceRow key={i} p={`n${i}`} staff={staff} isNew />
          ))}
        </div>
      )}
      <input type="hidden" name="new_n" value={n} />
      {n < max ? (
        <button type="button" onClick={() => setN(n + 1)} className="btn btn-dashed !min-h-11 text-sm">
          ➕ Agregar un servicio o producto
        </button>
      ) : (
        room <= 0 && <p className="muted text-center text-[12.5px]">Llegaste al máximo de tu plan. Ocultá alguno o pedí más a Mats.</p>
      )}
    </div>
  );
}
