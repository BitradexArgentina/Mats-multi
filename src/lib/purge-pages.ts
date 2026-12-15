import { getCloudflareContext } from "@opennextjs/cloudflare";

type Kv = { delete: (k: string) => Promise<void> };

/**
 * Borra la copia compartida (KV) de la página de ventas y la de contratar (ver cf/worker.js),
 * para que un cambio de planes, precios o promos se vea enseguida. Fuera de Cloudflare no hace nada.
 */
export async function purgeSalesPages() {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const kv = (env as unknown as { PAGES?: Kv }).PAGES;
    if (kv) await Promise.all(["p:/", "p:/comprar"].map((k) => kv.delete(k)));
  } catch {}
}
