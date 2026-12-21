import { hasFeature, type FeatureKey } from "./features";
import type { Business } from "@/types/db";

/**
 * Guía «Seguí mejorando tu tienda» (pedido Maty, ronda 32). Se arma con lo que incluye el plan de la tienda,
 * así que cambia sola al subir o bajar de plan. Primero lo que más ayuda a vender.
 */
export type GuideTip = { icon: string; t: string; d: string; href: string };

export function guideFor(biz: Pick<Business, "slug" | "plan" | "tier" | "features"> & { plans?: Business["plans"] }): GuideTip[] {
  const base = `/${biz.slug}/admin`;
  const on = (f: FeatureKey) => hasFeature(biz as Business, f);
  const tips: (GuideTip | false)[] = [
    { icon: "📝", t: "Completá la ficha de cada servicio", d: "Qué incluye, cuánto dura, cuidados y preguntas frecuentes. Un servicio bien explicado se reserva más y se consulta menos.", href: `${base}/catalogo` },
    on("fotos") && { icon: "📸", t: "Subí fotos reales de tus trabajos", d: "Hasta 8 fotos por servicio. Las fotos propias generan más confianza que cualquier texto.", href: `${base}/catalogo` },
    { icon: "✍️", t: "Revisá textos y colores", d: on("diseno") ? "Títulos, bienvenida, colores, fondo y secciones con la identidad de tu marca." : "Títulos, bienvenida y botones con tus palabras.", href: `${base}/marca` },
    (on("trabajos") || on("promo")) && { icon: "🖼️", t: "Armá tu carrusel y tu promo", d: "Trabajos de antes y después arriba de todo y un cartel con una oferta al entrar.", href: `${base}/vidriera` },
    (on("cupones") || on("giftcards") || on("fidelidad")) && { icon: "🎀", t: "Vendé más", d: [on("giftcards") && "gift cards", on("cupones") && "cupones", on("fidelidad") && "tarjeta de fidelidad"].filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase()) + ": para que te regalen, vuelvan y te recomienden.", href: on("giftcards") ? `${base}/giftcards` : `${base}/promos` },
    on("mp_auto") && { icon: "💳", t: "Conectá Mercado Pago", d: "La seña se cobra y el turno se confirma solo, sin revisar comprobantes.", href: `${base}/cobros` },
    on("push") && { icon: "🔔", t: "Activá los avisos en tu celular", d: "Te enterás de cada reserva al instante, aunque tengas el celular bloqueado.", href: base },
    on("invitados") && { icon: "👥", t: "Sumá a tu equipo", d: "Cada profesional entra con su usuario y solo ve lo que le permitís.", href: `${base}/cuenta` },
    on("studio") && { icon: "⭐", t: "Pedí reseñas", d: "Después de cada turno le llega al cliente un mail para opinar. Las reseñas venden por vos.", href: `${base}/resenas` },
    on("academia") && { icon: "🎓", t: "Cargá tu primer curso", d: "Tu academia online con campus, cuotas y certificado.", href: `/${biz.slug}/academia#/panel` },
    { icon: "📲", t: "Compartí tu tienda", d: "Link para tu bio de Instagram, QR para el local y textos listos para tus estados.", href: `${base}/compartir` },
  ];
  return tips.filter((x): x is GuideTip => Boolean(x));
}
