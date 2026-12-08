import { requireMember } from "@/lib/admin";
import { hasFeature } from "@/lib/features";

/** Copia de seguridad: todos los datos de la tienda en un JSON (solo el dueño). */
export async function GET(_req: Request, ctx: RouteContext<"/[slug]/admin/backup">) {
  const { slug } = await ctx.params;
  const { biz, supabase, owner } = await requireMember(slug);
  if (!owner || !hasFeature(biz, "backups")) return new Response("No autorizado", { status: 403 });
  const all = async (table: "items" | "staff" | "bookings" | "orders" | "clients" | "coupons" | "giftcards" | "waitlist" | "reviews") => {
    const out: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data } = await supabase.from(table).select("*").eq("business_id", biz.id).range(from, from + 999);
      out.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    return out;
  };
  const [items, staff, bookings, orders, clients, coupons, giftcards, waitlist, reviews] = await Promise.all(
    (["items", "staff", "bookings", "orders", "clients", "coupons", "giftcards", "waitlist", "reviews"] as const).map(all),
  );
  const body = JSON.stringify(
    { tienda: { slug: biz.slug, name: biz.name, brand: biz.brand, contact: biz.contact, payments: biz.payments, booking: biz.booking }, items, staff, bookings, orders, clients, coupons, giftcards, waitlist, reviews, fecha: new Date().toISOString() },
    null,
    2,
  );
  return new Response(body, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="copia-${biz.slug}-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
