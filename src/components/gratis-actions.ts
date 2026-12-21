"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { refreshStore } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";

/** El dueño reabre su tienda Gratis pausada por falta de uso (la base revisa que haya lugar). */
export async function wakeStore(slug: string, businessId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("gratis_wake", { p_business: businessId });
  refreshStore(slug, businessId);
  revalidatePath(`/${slug}`, "layout");
  redirect(`/${slug}/admin${error ? `?oops=${error.message.includes("SIN_LUGAR") ? "SIN_LUGAR" : "NO_EXISTE"}` : ""}`);
}
