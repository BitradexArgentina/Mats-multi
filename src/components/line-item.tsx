import { formatPrice } from "@/lib/format";
import { whenShort } from "@/lib/slots";
import type { CartLine } from "./cart";
import { IconCal, IconClock, IconTrash } from "./icons";

// Tonos metálicos para distinguir cada renglón: oro, platino, bronce, oro rosa, champagne, plata.
const TONES = ["var(--pk)", "#d9dde3", "#c08a52", "#e2a98f", "#f1dca6", "#a9adb3"];

/** Renglón compacto de carrito / resumen con identificador por servicio (número + color). */
export function LineItem({ line, n, tz, onRemove, label }: { line: CartLine; n: number; tz: string; onRemove?: () => void; label?: number }) {
  const tone = TONES[n % TONES.length];
  const when = line.s ? whenShort(line.s, line.duration ?? 60, tz) : null;
  const tag = line.kind === "service" ? `S${label ?? n + 1}` : "P";
  return (
    <li
      className="relative flex items-center gap-2.5 overflow-hidden rounded-xl border bg-[linear-gradient(160deg,#14110c,#080706)] py-1.5 pl-3.5 pr-1.5"
      style={{ borderColor: `color-mix(in srgb, ${tone} 45%, transparent)` }}
    >
      <i className="absolute inset-y-0 left-0 w-1" style={{ background: tone }} />
      <span className="relative shrink-0">
        {line.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={line.image} alt="" className="h-10 w-10 rounded-lg object-cover" />
        ) : (
          <span className="ph-soft grid h-10 w-10 place-items-center rounded-lg !border-0">
            <span className="ph-letter text-lg">{line.name.charAt(0)}</span>
          </span>
        )}
        <b
          className="absolute -bottom-1 -right-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full border border-[#050505] px-1 text-[9.5px] font-extrabold text-[#140f06]"
          style={{ background: tone }}
          title={line.kind === "service" ? `Servicio ${label ?? n + 1}` : "Producto"}
        >
          {tag}
        </b>
      </span>
      <div className="min-w-0 flex-1">
        <b className="font-head block truncate text-[13.5px] font-semibold leading-tight tracking-[-.005em]">{line.name}</b>
        <span className="flex items-center gap-2.5 whitespace-nowrap text-[12.5px] font-medium leading-tight tabular-nums text-[var(--soft)]">
          {when ? (
            <>
              <span className="flex items-center gap-1">
                <IconCal size={12} /> {when.day}
              </span>
              <span className="flex items-center gap-1">
                <IconClock size={12} /> {when.time}
              </span>
            </>
          ) : (
            <span>Producto · Cantidad {line.q}</span>
          )}
        </span>
      </div>
      <b className="font-head shrink-0 text-sm tabular-nums" style={{ color: tone }}>
        {formatPrice(line.price * line.q)}
      </b>
      {onRemove ? (
        <button onClick={onRemove} className="muted grid h-8 w-8 shrink-0 place-items-center" aria-label={`Quitar ${line.name}`}>
          <IconTrash size={17} />
        </button>
      ) : (
        <span className="w-1" />
      )}
    </li>
  );
}
