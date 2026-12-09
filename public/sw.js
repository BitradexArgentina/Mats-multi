/* Mats: avisos push del panel (reserva nueva aunque el celular esté bloqueado). */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { title: "🔔 Nueva reserva", body: e.data ? e.data.text() : "" };
  }
  e.waitUntil(
    self.registration.showNotification(d.title || "🔔 Nueva reserva", {
      body: d.body || "Entró una reserva nueva",
      icon: "/brand/icon-192.png",
      badge: "/brand/badge.png",
      tag: d.tag || "mats-aviso",
      renotify: true,
      silent: false,
      requireInteraction: true,
      vibrate: d.vibrate || [300, 120, 300, 120, 300],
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
