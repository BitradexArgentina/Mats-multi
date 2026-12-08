import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";
import type { Business, Item } from "@/types/db";

/** Negocio activo por identificador. 404 si no existe o está suspendido. */
export async function getBusiness(slug: string): Promise<Business> {
  if (!supabaseConfigured) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.from("businesses").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  if (!data) notFound();
  return data;
}

/** Catálogo visible de un negocio. La RLS ya filtra por negocio activo. */
export async function listItems(businessId: string): Promise<Item[]> {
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
}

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
/** El color de la demo original (#e9a8ff) era muy claro: se usa el violeta de Luciana. */
export function brandColor(primary?: string) {
  return !primary || primary === "#e9a8ff" ? "#b13cf0" : primary;
}

export function brandStyle(b: Business): React.CSSProperties {
  return {
    "--brand": brandColor(b.brand.primary),
    "--brand-accent": b.brand.accent ?? "#f0abfc",
  } as React.CSSProperties;
}
