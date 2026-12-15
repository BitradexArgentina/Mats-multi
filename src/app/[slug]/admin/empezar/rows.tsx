"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { shrink } from "@/components/image-upload";
import { createClient } from "@/lib/supabase/client";

export type WzStaff = { id: string; name: string };
export type WzItem = { id: string; name: string; kind: "service" | "product"; price: number; old_price: number; duration_min: number | null; staff: string[]; photos?: { url: string; own: boolean }[] };

const field = "w-full rounded-xl border border-[var(--line)] bg-[var(--s1)] p-2.5 text-[var(--ink)]";
const money = (n: number) => `$${n.toLocaleString("es-AR")}`;
/** Precio anterior sugerido: hasta 30% más (redondeado hacia abajo a $100, así nunca pasa del 30%). */
export const suggestOld = (p: number) => (p >= 1000 ? Math.floor((p * 1.3) / 100) * 100 : Math.floor(p * 1.3));
const digits = (v: string) => Math.max(0, Math.round(Number(v.replace(/\D/g, "")) || 0));

/**
 * Un renglón del paso «Tus precios»: tipo (servicio o producto), nombre, precio, precio anterior sugerido,
 * duración y quién lo hace. `p` es el prefijo de los campos (id del servicio o «n0», «n1»… para los nuevos).
 */
export function PriceRow({ p, n, item, staff, bizId, isNew = false, onRemove }: { p: string; n: number; item?: WzItem; staff: WzStaff[]; bizId: string; isNew?: boolean; onRemove?: () => void }) {
  const [kind, setKind] = useState<"service" | "product">(item?.kind ?? "service");
  const [name, setName] = useState(item?.name ?? "");
  const [price, setPrice] = useState(item?.price ? String(item.price) : "");
  const [old, setOld] = useState(item?.old_price ? String(item.old_price) : "");
  const [hide, setHide] = useState(false);
  const [del, setDel] = useState(false);
  const pr = digits(price);
  const sug = suggestOld(pr);
  const od = digits(old);
  const showTip = pr > 0 && !od;
  const pct = pr > 0 && od > pr ? Math.round(((od - pr) / od) * 100) : 0;
  // Eliminado: queda una franja con «Deshacer»; se borra de verdad al tocar «Guardar y seguir».
  if (del)
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-red-400/40 bg-red-500/[.06] px-3.5 py-3 text-[13px]">
        <input type="hidden" name="id" value={p} />
        <input type="hidden" name={`del_${p}`} value="on" />
        <span className="min-w-0 flex-1">
          🗑 <b>{name || "Este servicio"}</b> se elimina al tocar «Guardar y seguir».
        </span>
        <button type="button" onClick={() => setDel(false)} className="chip !h-8 shrink-0 !px-3 text-[12px]">
          Deshacer
        </button>
      </div>
    );
  return (
    <div className={`card space-y-2.5 !rounded-2xl p-3.5 ${hide ? "opacity-55" : ""}`}>
      {!isNew && <input type="hidden" name="id" value={p} />}
      <div className="flex items-center gap-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full [background:var(--metal)] text-[13px] font-bold text-[#17130b]">{n}</span>
        <b className="min-w-0 flex-1 truncate text-[15px]">{name || (isNew ? "Nuevo" : "Sin nombre")}</b>
        <span className="shrink-0 rounded-full border border-[var(--gold-line)] px-2 py-0.5 text-[11px] text-[var(--soft)]">
          {hide ? "Oculto" : kind === "service" ? "Servicio" : "Producto"}
        </span>
      </div>
      <RowPhotos p={p} bizId={bizId} cur={item?.photos ?? []} />
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <input name={`name_${p}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Nombre" aria-label="Nombre" className={field} />
        <select name={`kind_${p}`} value={kind} onChange={(e) => setKind(e.target.value === "product" ? "product" : "service")} aria-label="Tipo" className={`${field} !w-auto`}>
          <option value="service">Servicio (con turno)</option>
          <option value="product">Producto (se compra)</option>
        </select>
      </div>
      <div className={`grid gap-2 ${kind === "service" ? "grid-cols-3" : "grid-cols-2"}`}>
        <label className="block min-w-0">
          <span className="mb-0.5 block truncate text-[11px] text-[var(--soft)]">Precio</span>
          <span className="relative block">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--soft)]">$</span>
            <input name={`price_${p}`} value={price} onChange={(e) => setPrice(e.target.value)} inputMode="numeric" aria-label="Precio" className={`${field} pl-6`} />
          </span>
        </label>
        <label className="block min-w-0">
          <span className="mb-0.5 block truncate text-[11px] text-[var(--soft)]">Precio anterior</span>
          <span className="relative block">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--soft)]">$</span>
            <input name={`old_${p}`} value={old} onChange={(e) => setOld(e.target.value)} inputMode="numeric" placeholder="opcional" aria-label="Precio anterior (opcional)" className={`${field} pl-6 placeholder:text-[12px]`} />
          </span>
        </label>
        {kind === "service" && (
          <label className="block min-w-0">
            <span className="mb-0.5 block truncate text-[11px] text-[var(--soft)]">Duración</span>
            <span className="relative block">
              <input name={`dur_${p}`} type="number" min={5} max={600} step={5} defaultValue={item?.duration_min ?? 60} aria-label="Minutos" className={`${field} pr-9`} />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[12px] text-[var(--soft)]">min</span>
            </span>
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
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hair)] pt-2.5">
        {!isNew ? (
          <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[var(--soft)]">
            <input type="checkbox" name={`hide_${p}`} checked={hide} onChange={(e) => setHide(e.target.checked)} className="h-4 w-4 accent-[var(--pk)]" /> Ocultar por ahora (no se borra)
          </label>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => (isNew ? onRemove?.() : setDel(true))}
          className="rounded-full border border-red-400/45 px-3 py-1.5 text-[12.5px] font-semibold text-red-300"
        >
          🗑 {isNew ? "Quitar" : "Eliminar"}
        </button>
      </div>
    </div>
  );
}

/** Renglones vacíos para sumar servicios o productos nuevos (hasta lo que permite el plan). */
export function NewRows({ staff, room, start, bizId }: { staff: WzStaff[]; room: number; start: number; bizId: string }) {
  // Cada renglón nuevo tiene su número fijo (n0, n1…); «Quitar» lo saca de la lista sin mover los demás.
  const [keys, setKeys] = useState<number[]>([]);
  const [next, setNext] = useState(0);
  const max = Math.min(20, room);
  return (
    <div className="space-y-3">
      {keys.map((k, i) => (
        <PriceRow key={k} p={`n${k}`} n={start + i + 1} staff={staff} bizId={bizId} isNew onRemove={() => setKeys(keys.filter((x) => x !== k))} />
      ))}
      <input type="hidden" name="new_n" value={next} />
      {keys.length < max && next < 20 ? (
        <button
          type="button"
          onClick={() => {
            setKeys([...keys, next]);
            setNext(next + 1);
          }}
          className="btn btn-dashed !min-h-11 text-sm"
        >
          ➕ Agregar un servicio o producto
        </button>
      ) : (
        room <= 0 && <p className="muted text-center text-[12.5px]">Llegaste al máximo de tu plan. Ocultá alguno o pedí más a Mats.</p>
      )}
    </div>
  );
}

/** Sube una foto (achicada a WebP) a la carpeta de la tienda y devuelve el link público. */
async function upload(bizId: string, f: File) {
  const blob = await shrink(f, 1400);
  const path = `${bizId}/items/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.webp`;
  const sb = createClient();
  const { error } = await sb.storage.from("media").upload(path, blob, { contentType: "image/webp", cacheControl: "31536000" });
  if (error) throw error;
  return sb.storage.from("media").getPublicUrl(path).data.publicUrl;
}

/**
 * Fotos del servicio con un toque (pedido Maty): van 2 por servicio, pero con 1 ya se puede publicar.
 * Marca las de muestra de la plantilla para que las cambie. Nunca traba el paso: se puede seguir y subirlas después.
 */
function RowPhotos({ p, bizId, cur }: { p: string; bizId: string; cur: { url: string; own: boolean }[] }) {
  const [vals, setVals] = useState(["", ""]);
  const [busy, setBusy] = useState(-1);
  const [err, setErr] = useState(false);
  const refs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];
  const slot = (i: number) => (vals[i] ? { url: vals[i], own: true } : cur[i]);
  const mine = [0, 1].filter((i) => slot(i)?.own).length;
  const demo = [0, 1].some((i) => slot(i) && !slot(i)!.own);
  async function onFile(i: number, f?: File) {
    if (!f) return;
    setBusy(i);
    setErr(false);
    try {
      const url = await upload(bizId, f);
      setVals((v) => v.map((x, k) => (k === i ? url : x)));
    } catch {
      setErr(true);
    } finally {
      setBusy(-1);
      const r = refs[i].current;
      if (r) r.value = "";
    }
  }
  return (
    <div className="flex items-center gap-3">
      {[0, 1].map((i) => {
        const sl = slot(i);
        return (
          <span key={i} className="shrink-0">
            <input type="hidden" name={`photo${i ? "2" : ""}_${p}`} value={vals[i]} />
            <button type="button" onClick={() => refs[i].current?.click()} disabled={busy >= 0} className={`relative grid h-16 w-16 place-items-center overflow-hidden rounded-xl border border-dashed bg-[var(--s1)] text-[20px] ${sl && !sl.own ? "border-amber-400/60" : "border-[var(--gold-line)]"}`} aria-label={`Foto ${i + 1} del servicio`}>
              {sl ? <img src={sl.url} alt="" className="h-full w-full object-cover" /> : <span className="text-center text-[11px] leading-tight text-[var(--soft)]">📷<br />Foto {i + 1}</span>}
              {sl && !sl.own && <span className="absolute inset-x-0 bottom-0 bg-black/70 py-0.5 text-center text-[9.5px] text-amber-200">muestra</span>}
              {busy === i && <span className="absolute inset-0 grid place-items-center bg-black/60 text-[10.5px]">Subiendo…</span>}
            </button>
            <input ref={refs[i]} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(i, e.target.files?.[0])} />
          </span>
        );
      })}
      <div className="min-w-0 flex-1 text-[12.5px] leading-snug">
        {mine >= 2 ? (
          <span className="text-emerald-300">✓ Fotos listas</span>
        ) : mine === 1 ? (
          <span className="text-emerald-300">✓ Ya se puede publicar. Sumá una 2.ª foto si tenés.</span>
        ) : demo ? (
          <span className="text-amber-300">Son fotos de muestra: tocá y subí una de tu trabajo.</span>
        ) : (
          <span className="text-[var(--soft)]">Tocá y subí 1 o 2 fotos de este servicio. Con fotos reales se reserva mucho más.</span>
        )}
        {err && <span className="block text-red-300">No se pudo subir. Probá con otra foto.</span>}
      </div>
    </div>
  );
}
