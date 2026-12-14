import type { ReactNode } from "react";

/**
 * Celular en miniatura con la parte de la tienda marcada en dorado.
 * Sirve para que el dueño vea de un vistazo DÓNDE aparece cada cosa que cambia en Marca.
 */
export type Zone =
  | "tab"
  | "banner"
  | "logo"
  | "eyebrow"
  | "title"
  | "welcome"
  | "buttons"
  | "hero"
  | "perks"
  | "services"
  | "giftcards"
  | "map"
  | "cartel"
  | "redes"
  | "bg"
  | "colors"
  | "font"
  | "sections";

const GOLD = "#e3bd6a";
const DIM = "rgba(255,255,255,.16)";

export function MiniStore({ zone, className = "" }: { zone: Zone | Zone[]; className?: string }) {
  const z = new Set(Array.isArray(zone) ? zone : [zone]);
  const on = (...k: Zone[]) => k.some((x) => z.has(x)) || (z.has("hero") && k.some((x) => ["eyebrow", "title", "welcome", "buttons"].includes(x)));
  const f = (...k: Zone[]) => (on(...k) ? GOLD : DIM);
  const sec = z.has("sections");
  const col = z.has("colors");
  const font = z.has("font");
  return (
    <svg viewBox="0 0 60 110" className={`h-[116px] w-[63px] shrink-0 ${className}`} aria-hidden="true">
      {/* cuerpo del celular y fondo de la tienda */}
      <rect x="1" y="1" width="58" height="108" rx="8" fill={z.has("bg") ? "#5a4421" : "#0d0c0a"} stroke={z.has("bg") ? GOLD : "rgba(255,255,255,.35)"} strokeWidth={z.has("bg") ? 2 : 1.2} />
      {/* pestaña del navegador */}
      <rect x="6" y="5" width="22" height="5" rx="2" fill={f("tab")} />
      <rect x="30" y="6.5" width="24" height="2" rx="1" fill={DIM} />
      {/* banner y logo */}
      <rect x="5" y="13" width="50" height="17" rx="3" fill={on("banner") ? GOLD : "rgba(255,255,255,.08)"} />
      <rect x="22" y="17" width="16" height="9" rx="2" fill={on("logo") ? GOLD : on("banner") ? "#8a6a2c" : DIM} stroke={on("logo") ? "#fff" : "none"} strokeWidth=".8" />
      {/* portada: texto chico, nombre, bienvenida, botones */}
      <rect x="8" y="33" width="14" height="2" rx="1" fill={f("eyebrow")} />
      <rect x="8" y="37" width="34" height="4.5" rx="1.5" fill={on("title") || font ? GOLD : DIM} />
      <rect x="8" y="43.5" width="42" height="2" rx="1" fill={f("welcome")} />
      <rect x="8" y="47" width="30" height="2" rx="1" fill={f("welcome")} />
      <rect x="8" y="51" width="21" height="5" rx="2.5" fill={on("buttons") || col ? GOLD : DIM} />
      <rect x="31" y="51" width="21" height="5" rx="2.5" fill="none" stroke={on("buttons") ? GOLD : DIM} strokeWidth=".9" />
      {/* recuadro de beneficios */}
      <rect x="5" y="59" width="50" height="9" rx="2" fill={on("perks") || sec ? GOLD : "none"} fillOpacity={on("perks") ? 1 : 0.35} stroke={DIM} strokeWidth=".8" />
      {/* servicios */}
      <rect x="5" y="71" width="50" height="7" rx="2" fill={on("services") || sec ? GOLD : DIM} fillOpacity={on("services") ? 1 : sec ? 0.35 : 1} />
      <rect x="5" y="80" width="50" height="7" rx="2" fill={on("services") || sec ? GOLD : DIM} fillOpacity={on("services") ? 1 : sec ? 0.35 : 1} />
      {(col || font) && (
        <>
          <rect x="8" y="73" width="18" height="2.4" rx="1" fill={font ? "#fff" : DIM} />
          <rect x="40" y="73" width="12" height="2.4" rx="1" fill={col ? "#fff" : DIM} />
          <rect x="8" y="82" width="18" height="2.4" rx="1" fill={font ? "#fff" : DIM} />
          <rect x="40" y="82" width="12" height="2.4" rx="1" fill={col ? "#fff" : DIM} />
        </>
      )}
      {/* gift cards, ubicación, cartel final, redes */}
      <rect x="5" y="89.5" width="24" height="5" rx="1.5" fill={on("giftcards") || sec ? GOLD : DIM} fillOpacity={on("giftcards") ? 1 : sec ? 0.35 : 1} />
      <rect x="31" y="89.5" width="24" height="5" rx="1.5" fill={on("map") || sec ? GOLD : DIM} fillOpacity={on("map") ? 1 : sec ? 0.35 : 1} />
      <rect x="5" y="96.5" width="50" height="4" rx="1.5" fill={on("cartel") || sec ? GOLD : DIM} fillOpacity={on("cartel") ? 1 : sec ? 0.35 : 1} />
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} cx={21 + i * 6} cy="104.5" r="2" fill={f("redes")} />
      ))}
    </svg>
  );
}

/** Bloque de Marca: dibujito con la zona marcada + qué es y dónde se ve, y debajo el casillero. */
export function Spot({ zone, title, where, children }: { zone: Zone | Zone[]; title: string; where: string; children?: ReactNode }) {
  return (
    <div className="card space-y-3 p-3">
      <div className="flex items-center gap-3">
        <MiniStore zone={zone} />
        <div className="min-w-0">
          <b className="block text-[15px] leading-tight">{title}</b>
          <span className="mt-1 block text-[12.5px] leading-snug text-[var(--soft)]">📍 {where}</span>
        </div>
      </div>
      {children}
    </div>
  );
}

/** Botón para abrir la tienda en otra pestaña y ver cómo va quedando. `compact` = chip chico (al lado del título o junto a Guardar). */
export function SeeStore({ slug, className = "", compact = false }: { slug: string; className?: string; compact?: boolean }) {
  return (
    <a
      href={`/${slug}`}
      target="_blank"
      rel="noopener"
      title="Abre tu tienda en otra pestaña, tal como la ven tus clientes"
      className={compact ? `chip !h-10 shrink-0 gap-1.5 !px-3.5 text-[13px] font-semibold ${className}` : `btn btn-outline !min-h-12 gap-2 ${className}`}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
      Ver mi tienda
    </a>
  );
}
