import { formatPrice } from "@/lib/format";
import { whenLabel } from "@/lib/slots";
import type { CartLine } from "./cart";
import { IconCal, IconClock, IconTrash } from "./icons";

/** Colores para distinguir cada servicio del carrito. */
const TONES = ["var(--pk)", "#2dd4a4", "#f5a524", "#38bdf8", "#f472b6", "#a3e635"];

/** Renglón de carrito / resumen con identificador por servicio (número, color y tipo). */
export function LineItem({ line, n, tz, onRemove, label }: { line: CartLine; n: number; tz: string; onRemove?: () => void; label?: number }) {
  const tone = TONES[n % TONES.length];
  const [day, time] = line.s ? whenLabel(line.s, line.duration ?? 60, tz).split(" · ") : [];
  return (
    <li
      className="relative flex items-center gap-3 overflow-hidden rounded-[14px] border bg-white/[.04] py-2.5 pl-4 pr-2.5"
      style={{ borderColor: `color-mix(in srgb, ${tone} 55%, transparent)` }}
    >
      <i className="absolute inset-y-0 left-0 w-1.5" style={{ background: tone }} />
      <span className="relative shrink-0">
        {line.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={line.image} alt="" className="h-12 w-12 rounded-[10px] object-cover" />
        ) : (
          <span className="ph-soft font-display grid h-12 w-12 place-items-center rounded-[10px] text-xl text-[#6d1fa8]">{line.name.charAt(0)}</span>
        )}
        <b
          className="absolute -left-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full border-2 border-[#0e0614] text-[11px] text-[#0e0614]"
          style={{ background: tone }}
        >
          {n + 1}
        </b>
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <span
          className="inline-block rounded-full px-2 py-px text-[10px] font-bold uppercase tracking-wider"
          style={{ background: `color-mix(in srgb, ${tone} 20%, transparent)`, color: tone }}
        >
          {line.kind === "service" ? `Servicio ${label ?? n + 1}` : `Producto · x${line.q}`}
        </span>
        <b className="font-head block text-[13.5px] font-semibold leading-tight">{line.name}</b>
        {day && (
          <span className="flex flex-wrap gap-x-3 text-[12.5px] text-white/85">
            <span className="flex items-center gap-1">
              <IconCal size={13} /> {day}
            </span>
            <span className="flex items-center gap-1">
              <IconClock size={13} /> {time}
            </span>
          </span>
        )}
      </div>
      <b className="font-head shrink-0 text-sm" style={{ color: tone }}>
        {formatPrice(line.price * line.q)}
      </b>
      {onRemove && (
        <button onClick={onRemove} className="muted shrink-0 p-1" aria-label={`Quitar ${line.name}`}>
          <IconTrash size={19} />
        </button>
      )}
    </li>
  );
}
