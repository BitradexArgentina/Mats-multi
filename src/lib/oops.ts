import { headers } from "next/headers";
import { redirect } from "next/navigation";

/**
 * Error de una acción del panel: en vez de una pantalla técnica, vuelve a la misma pantalla
 * con ?oops=<código> y el panel muestra qué pasó y qué hacer, en palabras simples.
 */
export async function oops(msg: string): Promise<never> {
  const code = (String(msg).match(/[A-Z][A-Z_]{3,}/)?.[0] ?? "ERROR").slice(0, 40);
  const ref = (await headers()).get("referer") ?? "";
  let path = "/";
  try {
    const u = new URL(ref);
    u.searchParams.delete("oops");
    u.searchParams.set("oops", code);
    path = u.pathname + u.search;
  } catch {}
  redirect(path);
}
