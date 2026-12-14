import { listItems } from "@/lib/business";
import { hasFeature } from "@/lib/features";
import { createPublicClient } from "@/lib/supabase/public";
import type { Rec } from "@/components/recs";
import type { Business, StaffHours } from "@/types/db";

/** Servicios y productos para sumar sin salir de la compra: primero los que eligió el dueño en Vidriera. */
export async function buildRecs(biz: Business): Promise<{ recs: Rec[]; booking: boolean }> {
  const [items, staffRes] = await Promise.all([listItems(biz.id), createPublicClient().from("staff").select("id, name, hours, sort").eq("business_id", biz.id).eq("active", true)]);
  const hours = new Map((staffRes.data ?? []).map((x) => [x.id as string, x.hours as StaffHours | null]));
  const names = new Map((staffRes.data ?? []).map((x) => [x.id as string, x.name as string]));
  const pick = biz.brand.recs ?? [];
  const pos = (id: string) => (pick.includes(id) ? pick.indexOf(id) : 99);
  const recs: Rec[] = items
    .filter((i) => Number(i.price) > 0 && (i.kind === "product" ? i.stock == null || i.stock > 0 : Boolean(i.duration_min)))
    .sort((a, b) => pos(a.id) - pos(b.id))
    .slice(0, 14)
    .map((i) => ({
      id: i.id,
      kind: i.kind,
      name: i.name,
      category: i.category,
      price: Number(i.price),
      duration: i.duration_min,
      depositPct: i.deposit_pct,
      image: i.media.find((m) => m.type === "image")?.url,
      staff: i.staff_id && hours.has(i.staff_id) ? i.staff_id : null,
      hours: i.staff_id ? (hours.get(i.staff_id) ?? null) : null,
      pros: (() => {
        const ids = [...new Set([i.staff_id, ...(i.staff_more ?? [])].filter((x): x is string => !!x && hours.has(x)))];
        return ids.length > 1 ? ids.map((id) => ({ id, name: names.get(id) ?? "", hours: hours.get(id) ?? null })) : undefined;
      })(),
      stock: i.stock,
    }));
  return { recs, booking: hasFeature(biz, "turnero") && !biz.booking.paused };
}
