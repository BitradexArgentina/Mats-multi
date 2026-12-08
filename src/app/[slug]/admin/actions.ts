"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// La base valida que quien llama sea del negocio (is_member) en cada función.

export async function approveOrder(slug: string, orderId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("order_approve", { p_order: orderId });
  if (error) throw new Error(error.message);
  revalidatePath(`/${slug}/admin`);
}

export async function setBooking(slug: string, bookingId: string, status: "reservado" | "completado" | "cancelado") {
  const supabase = await createClient();
  const { error } = await supabase.rpc("bk_set", { p_id: bookingId, p_status: status });
  if (error) throw new Error(error.message);
  revalidatePath(`/${slug}/admin`);
}
