import { notFound } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";
import type { Business, Item } from "@/types/db";

/** Negocio activo por identificador. 404 si no existe o está suspendido. */
// cache(): layout y página piden el mismo negocio; así se consulta una sola vez por visita.
export const getBusiness = cache(async function getBusiness(slug: string): Promise<Business> {
  if (!supabaseConfigured) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.from("businesses").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  if (!data) notFound();
  data.brand = withDemoBrand(data.slug, data.brand);
  return data;
});

export const DEMO_SLUG = "demo";
/** La tienda demo es la muestra de Mats: si no tiene logo/banner propios, usa los de Mats. */
export function withDemoBrand<T extends { logo?: string; cover?: string }>(slug: string, brand: T): T {
  if (slug !== DEMO_SLUG) return brand;
  return { ...brand, logo: brand?.logo || MATS_LOGO, cover: brand?.cover || MATS_BANNER };
}
export const MATS_LOGO = "/brand/mats-logo.png";
export const MATS_BANNER = "/brand/mats-banner.webp";

/** Catálogo visible de un negocio. La RLS ya filtra por negocio activo. */
export const listItems = cache(async function listItems(businessId: string): Promise<Item[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .select("*")
    .eq("business_id", businessId)
    .eq("active", true)
    .order("sort")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
});

export async function getItem(businessId: string, id: string): Promise<Item | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .select("*")
    .eq("business_id", businessId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Colores de la marca como variables CSS para la tienda del negocio. */
/** Identidad Élite Dark: dorado champagne por defecto. Los violetas de las versiones anteriores pasan a dorado. */
const LEGACY = ["#e9a8ff", "#b13cf0", "#a855f7", "#c084fc", "#d4af6a", "#c9b48c"];
export function brandColor(primary?: string) {
  return !primary || LEGACY.includes(primary.toLowerCase()) ? "#d4aa55" : primary;
}

export function brandStyle(b: Business): React.CSSProperties {
  return {
    "--brand": brandColor(b.brand.primary),
    "--brand-accent": b.brand.accent ?? "#e6dcc6",
  } as React.CSSProperties;
}
