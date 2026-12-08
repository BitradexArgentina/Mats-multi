import { createClient as createSupabase } from "@supabase/supabase-js";
import type { Database } from "@/types/db";
import { supabaseKey, supabaseUrl } from "./env";

/** Cliente anónimo sin cookies: solo para datos públicos que se guardan en caché (tienda y catálogo). */
export function createPublicClient() {
  return createSupabase<Database>(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
