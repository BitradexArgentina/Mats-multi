import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import type { Database } from "@/types/db";
import { supabaseKey, supabaseUrl } from "./env";

/** Cliente de Supabase para Server Components, Server Functions y Route Handlers. */
export async function createClient() {
  // Los datos de Supabase son siempre de la petición real (sesión, vencimientos, turnos):
  // así Next no intenta pre-renderizarlos y no choca con Date.now() dentro de supabase-js.
  await connection();
  const cookieStore = await cookies();

  return createServerClient<Database>(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Llamado desde un Server Component: se ignora, el proxy refresca la sesión.
        }
      },
    },
  });
}
