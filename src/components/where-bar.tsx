"use client";

import { usePathname } from "next/navigation";

/** Dónde se ve lo que se edita en cada pantalla del panel (pedido de Maty, ronda 15). */
const WHERE: Record<string, string> = {
  "": "Solo en tu panel: novedades y lo que tenés que hacer hoy.",
  "/agenda": "Solo en tu panel. Los horarios y profesionales que configurás acá son los que ven tus clientes al reservar en la tienda.",
  "/catalogo": "Tienda: servicios y productos con fotos, precios y duración. Lo que apagás deja de verse.",
  "/clientas": "Solo en tu panel. Tus clientes no ven esta ficha.",
  "/mas": "Herramientas del panel. Cada sección te dice dónde se ve.",
  "/promos": "Tienda: las promos se muestran en la tienda y los cupones se usan en el checkout.",
  "/cobros": "Checkout de la tienda y de la academia: datos de transferencia y Mercado Pago.",
  "/vidriera": "Tienda (carrusel de trabajos y recomendados). Si tu academia no cargó trabajos propios, estos también se ven en la web de la academia.",
  "/cuenta": "Solo en tu panel: tu plan, tu clave y tu equipo.",
  "/compartir": "Material para compartir afuera: Instagram, WhatsApp y QR impreso.",
  "/backup": "Solo en tu panel: copia de seguridad de tus datos.",
  "/giftcards": "Tienda (sección Gift cards) y el mensaje que recibe quien la compra.",
};

export function WhereBar({ slug }: { slug: string }) {
  const path = usePathname() ?? "";
  const base = `/${slug}/admin`;
  if (!path.startsWith(base)) return null;
  const rest = path.slice(base.length).replace(/\/$/, "");
  const key = rest === "" ? "" : "/" + rest.split("/")[1];
  const text = WHERE[key];
  if (!text || key === "/marca") return null;
  return (
    <p className="rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--brand)_55%,transparent)] bg-[color-mix(in_srgb,var(--brand)_8%,transparent)] px-3.5 py-2.5 text-[12.5px] leading-snug text-[var(--soft)]">
      📍 <b className="text-[var(--ink)]">Dónde se ve:</b> {text}
    </p>
  );
}
