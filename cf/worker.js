// Entrada del Worker de Cloudflare: envuelve a OpenNext con una memoria corta de páginas públicas.
// Motivo: el plan gratis da 10 ms de proceso por pedido (error 1102 si se pasa). Una página pública
// ya armada se entrega desde memoria sin volver a armarla, y se renueva en segundo plano.
import open from "../.open-next/worker.js";
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "../.open-next/worker.js";

const FRESH = 60_000; // 1 min: se entrega tal cual
const STALE = 15 * 60_000; // hasta 15 min: se entrega y se renueva atrás
const MAX = 60; // páginas guardadas por instancia
const SKIP = /^\/(?:_next|api|auth|login|salir|restablecer|plataforma|pedido|cal|cdn-cgi)(?:\/|$)|\/(?:admin|carrito|checkout)(?:\/|$)|\/regalo\/./;
const mem = new Map(); // key -> {t, status, headers, body}
const busy = new Set();

// Segunda memoria, compartida entre instancias (KV gratis: 100.000 lecturas y 1.000 escrituras por día).
// Solo la página de ventas y la de contratar, sin parámetros: se arman como mucho cada 10 minutos
// (≈ 300 escrituras por día en total). Al guardar planes o promos desde el Panel maestro se borran al instante.
const KV_PAGES = new Set(["/", "/comprar"]);
const KV_FRESH = 10 * 60_000;
const KV_MAX = 24 * 3600_000;
const kvKey = (url) => "p:" + url.pathname;
const PROD_HOST = "mats-multi.multimats.workers.dev";
const kvAt = new Map(); // key -> cuándo se guardó en KV por última vez (para no escribir de más)

function keyOf(req, url) {
  if (req.method !== "GET") return null;
  if (SKIP.test(url.pathname)) return null;
  if (/\.[a-z0-9]{2,5}$/i.test(url.pathname) && !url.pathname.endsWith(".html")) return null;
  const ck = req.headers.get("cookie") || "";
  if (/(?:^|;\s*)sb-[^=]*auth-token/.test(ck)) return null; // con sesión: siempre fresco
  const h = req.headers;
  const rsc = h.get("rsc") ? [h.get("rsc"), h.get("next-router-prefetch") || "", h.get("next-router-segment-prefetch") || "", h.get("next-router-state-tree") || "", h.get("next-url") || ""].join("|") : "doc";
  return url.pathname + url.search + "#" + rsc;
}

async function store(key, res, kv, url) {
  if (res.status !== 200 || res.headers.has("set-cookie")) return res;
  const ct = res.headers.get("content-type") || "";
  if (!/text\/html|text\/x-component/.test(ct)) return res;
  const body = await res.arrayBuffer();
  const headers = [...res.headers].filter(([k]) => !/^(content-length|content-encoding|transfer-encoding|connection)$/i.test(k));
  if (mem.size >= MAX) mem.delete(mem.keys().next().value);
  mem.delete(key);
  mem.set(key, { t: Date.now(), headers, body });
  if (kv && url && Date.now() - (kvAt.get(key) || 0) >= KV_FRESH) {
    kvAt.set(key, Date.now());
    try {
      await kv.put(kvKey(url), body, { metadata: { t: Date.now(), h: headers } });
    } catch {}
  }
  return build(mem.get(key), "MISS");
}

function build(e, tag) {
  const h = new Headers(e.headers);
  h.set("x-mats-cache", tag);
  return new Response(e.body.slice(0), { status: 200, headers: h });
}

export default {
  async fetch(request, env, ctx) {
    let key = null;
    try {
      key = keyOf(request, new URL(request.url));
    } catch {}
    if (!key) return open.fetch(request, env, ctx);
    const e = mem.get(key);
    const age = e ? Date.now() - e.t : Infinity;
    if (e && age < FRESH) return build(e, "HIT");
    // Solo la dirección real usa la copia compartida: una versión de prueba (otra dirección) nunca la pisa.
    const kv = env.PAGES && new URL(request.url).hostname === PROD_HOST && key.endsWith("#doc") && !new URL(request.url).search && KV_PAGES.has(new URL(request.url).pathname) ? env.PAGES : null;
    if (kv) {
      try {
        const url = new URL(request.url);
        const { value, metadata } = await kv.getWithMetadata(kvKey(url), { type: "arrayBuffer" });
        if (metadata?.t) kvAt.set(key, metadata.t);
        const kvAge = metadata?.t ? Date.now() - metadata.t : Infinity;
        // Con copia propia vencida, solo sirve la de KV si es reciente; sin copia, también una más vieja (y se renueva).
        if (value && (kvAge < KV_FRESH || (!e && kvAge < KV_MAX))) {
          const hit = { t: Date.now() - Math.min(Date.now() - metadata.t, FRESH), headers: metadata.h, body: value };
          if (mem.size >= MAX) mem.delete(mem.keys().next().value);
          mem.set(key, hit);
          if (Date.now() - metadata.t >= KV_FRESH && !busy.has(key)) {
            busy.add(key);
            ctx.waitUntil(
              open
                .fetch(new Request(request), env, ctx)
                .then((r) => store(key, r, kv, url))
                .catch(() => {})
                .finally(() => busy.delete(key)),
            );
          }
          return build(hit, "KV");
        }
      } catch {}
    }
    if (e && age < STALE) {
      if (!busy.has(key)) {
        busy.add(key);
        ctx.waitUntil(
          open
            .fetch(request.clone ? new Request(request) : request, env, ctx)
            .then((r) => store(key, r, kv, new URL(request.url)))
            .catch(() => {})
            .finally(() => busy.delete(key)),
        );
      }
      return build(e, "STALE");
    }
    const res = await open.fetch(request, env, ctx);
    try {
      return await store(key, res, kv, new URL(request.url));
    } catch {
      return res;
    }
  },
};
