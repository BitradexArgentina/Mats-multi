import { hasFeature, type PlanMap } from "@/lib/features";
import { revalidateTag, unstable_cache } from "next/cache";
import { forget, memo } from "@/lib/memo";
import { notFound } from "next/navigation";
import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";
import { isHex, paletteOf, themeVars } from "@/lib/themes";
import type { Business, GratisCfg, Item, MatsBank, PlanInfoDb } from "@/types/db";

/**
 * Datos públicos guardados en memoria del servidor (la tienda abre sin ir a la base cada vez).
 * Se borran al instante cuando el dueño o Mats cambian algo (refreshStore), y igual se renuevan cada minuto.
 */
function publicBusiness(slug: string): Promise<Business | null> {
  return memo(`store-${slug}`, 20_000, () => unstable_cache(() => fetchBusiness(slug), ["biz", slug], { tags: ["stores", `store-${slug}`], revalidate: 60 })());
}
async function fetchBusiness(slug: string): Promise<Business | null> {
  const { data } = await createPublicClient().from("businesses").select("*").eq("slug", slug).maybeSingle();
  return (data as Business | null) ?? null;
}

/** Qué trae cada plan (lo arma Mats en el panel maestro → Planes). */
export function planDefaults(): Promise<PlanMap> {
  return memo("plans", 20_000, () =>
    unstable_cache(
      async () => {
        const { data } = await createPublicClient().rpc("plan_defaults");
        return (data ?? {}) as PlanMap;
      },
      ["plans"],
      { tags: ["stores"], revalidate: 60 },
    )(),
  );
}

/** Plan Gratis: topes y si hoy hay lugar para tiendas nuevas. null = la base todavía no lo tiene. */
export function gratisOffer(): Promise<(GratisCfg & { open: boolean }) | null> {
  return memo("gratis", 20_000, () =>
    unstable_cache(
      async () => {
        const { data } = await createPublicClient().rpc("gratis_offer");
        return data ?? null;
      },
      ["gratis"],
      { tags: ["stores"], revalidate: 60 },
    )(),
  );
}

function publicItems(businessId: string): Promise<Item[]> {
  return memo(`items-${businessId}`, 20_000, () => unstable_cache(() => fetchItems(businessId), ["items", businessId], { tags: ["stores", `items-${businessId}`], revalidate: 60 })());
}
async function fetchItems(businessId: string): Promise<Item[]> {
  const { data, error } = await createPublicClient()
    .from("items")
    .select("*")
    .eq("business_id", businessId)
    .eq("active", true)
    .order("sort")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Item[];
}

/** Borra la memoria de una tienda para que se vea el cambio al instante. */
export function refreshStore(slug?: string, businessId?: string) {
  if (slug) forget(`store-${slug}`);
  if (businessId) forget(`items-${businessId}`);
  if (!slug && !businessId) forget("");
  if (slug) revalidateTag(`store-${slug}`, { expire: 0 });
  if (businessId) revalidateTag(`items-${businessId}`, { expire: 0 });
  if (!slug && !businessId) revalidateTag("stores", { expire: 0 });
}

/** Negocio activo por identificador. 404 si no existe o está suspendido. */
// cache(): layout y página piden el mismo negocio; así se consulta una sola vez por visita.
export const getBusiness = cache(async function getBusiness(slug: string): Promise<Business> {
  if (!supabaseConfigured) notFound();
  let data = await publicBusiness(slug);
  if (!data) {
    // Tienda pausada: solo la ve su equipo (con su sesión).
    const supabase = await createClient();
    const r = await supabase.from("businesses").select("*").eq("slug", slug).maybeSingle();
    if (r.error) throw r.error;
    data = r.data;
  }
  if (!data) notFound();
  const [plans, offer, gratis] = await Promise.all([planDefaults(), matsOffer(), data.plan === "gratis" ? gratisOffer() : null]);
  return { ...data, ...(gratis ? { max_photos: gratis.photos } : {}), plans, grace: offer.grace, brand: withDemoBrand(data.slug, data.brand) };
});

export const DEMO_SLUG = "demo";
/** La tienda demo es la muestra de Mats: si no tiene logo/banner propios, usa los de Mats. */
export function withDemoBrand<T extends { logo?: string; cover?: string }>(slug: string, brand: T): T {
  if (slug !== DEMO_SLUG) return brand;
  return { ...brand, logo: brand?.logo || MATS_LOGO, cover: brand?.cover || MATS_BANNER };
}
export const MATS_LOGO = "/brand/mats-logo.png";
export const MATS_BANNER = "/brand/mats-banner.webp";

/** Catálogo visible de un negocio (público y en memoria). */
export const listItems = cache(async function listItems(businessId: string): Promise<Item[]> {
  return publicItems(businessId);
});

/** Un servicio/producto visible (sale de la memoria del catálogo, sin ir a la base). */
export async function getItem(businessId: string, id: string): Promise<Item | null> {
  return (await listItems(businessId)).find((i) => i.id === id) ?? null;
}

/** Colores de la marca como variables CSS para la tienda del negocio. */
/** Identidad Élite Dark: dorado champagne por defecto. Los violetas de las versiones anteriores pasan a dorado. */
const LEGACY = ["#e9a8ff", "#b13cf0", "#a855f7", "#c084fc", "#d4af6a", "#c9b48c"];
export function brandColor(primary?: string) {
  return !primary || LEGACY.includes(primary.toLowerCase()) ? "#d4aa55" : primary;
}

export function brandStyle(b: Business): React.CSSProperties {
  const br = b.brand ?? {};
  // Sin «Diseño libre», los colores propios (#…) vuelven a la lista.
  const free = hasFeature(b, "diseno");
  const ok = (k?: string) => (free || !isHex(k) ? k : undefined);
  return {
    ...themeVars({ accent: ok(br.palette), bg: ok(br.bg), font: br.font }, brandColor(br.primary)),
    "--brand-accent": br.accent ?? "#e6dcc6",
  } as React.CSSProperties;
}

/** Color del panel del dueño (puede ser distinto al de la tienda; si no eligió, el de la tienda). */
export function panelColor(b: Business): string {
  const br = b.brand ?? {};
  return br.panelPalette ? paletteOf(br.panelPalette).c : br.palette ? paletteOf(br.palette).c : brandColor(br.primary);
}

/** WhatsApp de Multi Mats para el pie de todas las tiendas (en memoria; se renueva al guardarlo en el panel maestro). */
export function matsContact(): Promise<string> {
  return memo("mats-contact", 600_000, () => unstable_cache(
    async () => {
      const { data } = await createPublicClient().rpc("mats_contact");
      return String(data ?? "");
    },
    ["mats-contact"],
    { tags: ["mats-contact"], revalidate: 3600 },
  )());
}

export type MatsOffer = {
  wa: string;
  price: number | null;
  trial: number;
  mp: boolean;
  /** % de descuento por pagar durante la prueba (0 = no hay). */
  early: number;
  /** Días que la tienda sigue abierta después de vencer. */
  grace: number;
  /** Descuento fundador en % (0 = no hay) y lugares que quedan. founder queda por compatibilidad. */
  founder: number | null;
  fpct: number;
  left: number;
  /** Meses que se pagan en el plan anual (10 = 2 gratis). */
  months: number;
  /** % de descuento por pagar con transferencia (0 = no hay). */
  tpct: number;
};

/** Precio, días de prueba y WhatsApp de Multi Mats para la página de venta. */
/** Nombre, precio y texto de cada plan pago (Panel maestro → Planes). */
export function planMeta(): Promise<Record<string, PlanInfoDb>> {
  return memo("plan-meta", 60_000, () =>
    unstable_cache(
      async () => {
        const { data } = await createPublicClient().rpc("plan_meta");
        return (data ?? {}) as Record<string, PlanInfoDb>;
      },
      ["plan-meta"],
      { tags: ["stores"], revalidate: 120 },
    )(),
  );
}

/** Datos bancarios de Multi Mats (para pagar el plan por transferencia). */
export function matsBank(): Promise<MatsBank> {
  return memo("mats-bank", 60_000, () =>
    unstable_cache(
      async () => {
        const { data } = await createPublicClient().rpc("mats_bank");
        return (data ?? {}) as MatsBank;
      },
      ["mats-bank"],
      { tags: ["stores"], revalidate: 300 },
    )(),
  );
}

export type SalesPromo = { title?: string; text?: string; cta?: string; to?: string; link?: string; img?: string; v?: string };
/** Promo emergente de la página de ventas (Panel maestro → Configuración). null = apagada. */
export function salesPromo(): Promise<SalesPromo | null> {
  return memo("sales-promo", 30_000, () =>
    unstable_cache(
      async () => {
        const { data } = await createPublicClient().rpc("sales_promo");
        return (data ?? null) as SalesPromo | null;
      },
      ["sales-promo"],
      { tags: ["sales-promo"], revalidate: 300 },
    )(),
  );
}

export type RecentSale = { k: string; kind?: "buy" | "trial"; n: string | null; tier: string; amount: number; at: string };
/** Compras reales de planes de los últimos 30 días, anonimizadas (recent_sales). */
export function recentSales(): Promise<RecentSale[]> {
  return memo("recent-sales", 60_000, () =>
    unstable_cache(
      async () => {
        const { data } = await createPublicClient().rpc("recent_sales");
        return Array.isArray(data) ? (data as RecentSale[]) : [];
      },
      ["recent-sales"],
      { tags: ["recent-sales"], revalidate: 300 },
    )(),
  );
}

export function matsOffer(): Promise<MatsOffer> {
  return memo("mats-offer", 300_000, () => unstable_cache(
    async () => {
      const { data } = await createPublicClient().rpc("mats_offer");
      const o = (data ?? {}) as Partial<MatsOffer>;
      return {
        wa: String(o.wa ?? ""),
        price: o.price == null ? null : Number(o.price),
        trial: Number(o.trial ?? 15),
        mp: Boolean(o.mp),
        early: Number(o.early ?? 0),
        grace: Number(o.grace ?? 0),
        founder: o.founder == null ? null : Number(o.founder),
        fpct: Number(o.fpct ?? 0),
        left: Number(o.left ?? 0),
        months: Number(o.months ?? 10),
        tpct: Number(o.tpct ?? 3),
      };
    },
    ["mats-offer"],
    { tags: ["mats-offer"], revalidate: 3600 },
  )());
}

/** Vista previa del link (WhatsApp, Instagram): nombre y foto de la tienda. */
export function storeOg(biz: { slug: string; name: string; brand: { logo?: string; cover?: string; welcome?: string } }, title?: string, desc?: string) {
  const b = withDemoBrand(biz.slug, biz.brand ?? {});
  const img = b.cover || b.logo;
  const t = title ?? biz.name;
  const d = desc ?? (b.welcome || `Reservá tu turno online en ${biz.name}.`);
  return {
    title: { absolute: t },
    description: d,
    openGraph: { title: t, description: d, siteName: biz.name, type: "website" as const, ...(img ? { images: [{ url: img, alt: biz.name }] } : {}) },
  };
}
