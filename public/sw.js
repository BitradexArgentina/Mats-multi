/* Mats: avisos push del panel (reserva nueva aunque el celular esté bloqueado). */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

/* Si Cloudflare corta una página por un momento (error 1102 / 5xx), la volvemos a pedir sola
   hasta 3 veces antes de mostrar un error. Solo páginas y navegación, nunca formularios ni pagos. */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function retry(req) {
  let last;
  for (let i = 0; i < 4; i++) {
    if (i) await wait(i * 200); // reintento rápido: 0,2 / 0,4 / 0,6 s (antes 0,5 / 1 / 1,5 s)
    try {
      last = await fetch(req.clone());
      if (last.status < 500) return last;
    } catch (err) {
      if (i === 3) throw err;
    }
  }
  return last;
}
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  let u;
  try { u = new URL(r.url); } catch { return; }
  if (u.origin !== self.location.origin || u.pathname.startsWith("/_next/static")) return;
  if (r.mode === "navigate" || r.headers.get("rsc")) e.respondWith(retry(r));
});
self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { title: "🔔 Nueva reserva", body: e.data ? e.data.text() : "" };
  }
  // Un solo aviso por novedad: si ya hay uno con la misma etiqueta, se reemplaza (con sonido y vibración).
  e.waitUntil(
    self.registration.showNotification(d.title || "🔔 Nueva reserva", {
      body: d.body || "Entró una reserva nueva",
      icon: d.icon || "/brand/icon-192.png",
      badge: "/brand/badge.png",
      image: d.image || undefined,
      tag: d.tag || "mats-aviso",
      renotify: true,
      silent: false,
      requireInteraction: true,
      timestamp: Date.now(),
      vibrate: d.vibrate || [300, 120, 300, 120, 300],
      actions: [{ action: "ver", title: "Ver ahora" }],
      data: { url: d.url || "/" },
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) {
          try {
            c.navigate(url);
          } catch {}
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
