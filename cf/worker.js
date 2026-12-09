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

async function store(key, res) {
  if (res.status !== 200 || res.headers.has("set-cookie")) return res;
  const ct = res.headers.get("content-type") || "";
  if (!/text\/html|text\/x-component/.test(ct)) return res;
  const body = await res.arrayBuffer();
  const headers = [...res.headers].filter(([k]) => !/^(content-length|content-encoding|transfer-encoding|connection)$/i.test(k));
  if (mem.size >= MAX) mem.delete(mem.keys().next().value);
  mem.delete(key);
  mem.set(key, { t: Date.now(), headers, body });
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
    if (e && age < STALE) {
      if (!busy.has(key)) {
        busy.add(key);
        ctx.waitUntil(
          open
            .fetch(request.clone ? new Request(request) : request, env, ctx)
            .then((r) => store(key, r))
            .catch(() => {})
            .finally(() => busy.delete(key)),
        );
      }
      return build(e, "STALE");
    }
    const res = await open.fetch(request, env, ctx);
    try {
      return await store(key, res);
    } catch {
      return res;
    }
  },
};
