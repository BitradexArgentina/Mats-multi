import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/db";
import { supabaseKey, supabaseUrl } from "./env";

/** Cliente de Supabase para Client Components. */
export function createClient() {
  return createBrowserClient<Database>(supabaseUrl, supabaseKey);
}
