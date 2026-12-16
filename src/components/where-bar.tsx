"use client";

import { usePathname } from "next/navigation";

/** Ayuda «?» de cada pantalla del panel: para qué sirve, dónde se ve y un ejemplo (3 líneas, se abre con un toque). */
type Help = { para: string; donde: string; ej: string };
const HELP: Record<string, Help> = {
  "": { para: "Ver de un vistazo lo nuevo y lo que tenés que hacer hoy.", donde: "Solo en tu panel.", ej: "Llegó una reserva: la ves en Novedades y la confirmás desde ahí." },
  "/agenda": { para: "Ver, confirmar y mover tus turnos, y configurar días, horarios y profesionales.", donde: "Los horarios que pongas acá son los que ven tus clientes al reservar.", ej: "Tocá «Confirmar» en un turno y le llega el aviso por WhatsApp." },
  "/catalogo": { para: "Cargar tus servicios y productos con foto, precio y quién lo atiende.", donde: "En la tienda, en la sección de servicios. Lo que apagás deja de verse.", ej: "Cargá «Corte + barba», $26.000, con una foto: ya se puede reservar." },
  "/clientas": { para: "Tener la ficha de cada cliente: visitas, cumpleaños y notas.", donde: "Solo en tu panel. Tus clientes no la ven.", ej: "Antes de atender, mirá qué se hizo la última vez." },
  "/mas": { para: "Encontrar el resto de las herramientas del panel.", donde: "Cada sección te dice dónde se ve.", ej: "Entrá a «Mi tienda» para cambiar el logo." },
  "/promos": { para: "Crear cupones de descuento y la tarjeta de fidelidad.", donde: "Los cupones se usan en el checkout de la tienda.", ej: "Creá «VERANO10» con 10% y mandalo como tarjeta por WhatsApp." },
  "/cobros": { para: "Cargar tu alias, CBU y Mercado Pago para recibir señas y pagos.", donde: "En el checkout de la tienda y de la academia.", ej: "Cargá tu alias y tus clientes lo ven al pagar la seña." },
  "/marca": { para: "Cambiar logo, fotos, colores y textos de tu tienda.", donde: "En toda tu tienda. Cada casillero te muestra en qué parte del celular aparece.", ej: "Subí tu logo y tocá «Ver mi tienda» para ver cómo quedó." },
  "/vidriera": { para: "Mostrar tus trabajos, sumar recomendados al pagar y activar una promo que aparece al entrar.", donde: "En la tienda: carrusel debajo de la portada y ventanita de promo.", ej: "Subí 4 fotos de trabajos y prendé el carrusel." },
  "/cuenta": { para: "Ver tu plan, cambiar tu clave y sumar gente a tu equipo.", donde: "Solo en tu panel.", ej: "Sumá a tu recepcionista para que maneje solo los turnos." },
  "/compartir": { para: "Llevar clientes a tu tienda: link, QR y textos listos.", donde: "Afuera: Instagram, WhatsApp y el mostrador del local.", ej: "Descargá el QR e imprimilo para el local." },
  "/backup": { para: "Bajar una copia de todos tus datos.", donde: "Solo en tu panel.", ej: "Descargá una copia una vez por mes y guardala." },
  "/giftcards": { para: "Confirmar, enviar y descontar las gift cards que te compran.", donde: "En la tienda (sección Gift cards) y en el mensaje que recibe quien la compra.", ej: "Llegó un pago: tocá «Pago recibido» y mandala por WhatsApp." },
};

export function WhereBar({ slug }: { slug: string }) {
  const path = usePathname() ?? "";
  const base = `/${slug}/admin`;
  if (!path.startsWith(base)) return null;
  const rest = path.slice(base.length).replace(/\/$/, "");
  const key = rest === "" ? "" : "/" + rest.split("/")[1];
  // Pedido de Maty: la ayuda desplegable solo va en el Inicio del panel (no en cada pantalla).
  if (key !== "") return null;
  const h = HELP[key];
  if (!h) return null;
  return (
    <details className="group rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--brand)_55%,transparent)] bg-[color-mix(in_srgb,var(--brand)_8%,transparent)] px-3.5 py-2 text-[13px] leading-snug">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[color-mix(in_srgb,var(--brand)_70%,transparent)] text-[13px]">?</span>
        ¿Para qué sirve esta pantalla?
        <span className="ml-auto opacity-60 transition group-open:rotate-180">▾</span>
      </summary>
      <ul className="mt-2 space-y-1 pb-1 text-[var(--soft)]">
        <li>
          🎯 <b className="text-[var(--ink)]">Para qué sirve:</b> {h.para}
        </li>
        <li>
          📍 <b className="text-[var(--ink)]">Dónde se ve:</b> {h.donde}
        </li>
        <li>
          💡 <b className="text-[var(--ink)]">Ejemplo:</b> {h.ej}
        </li>
      </ul>
    </details>
  );
}
