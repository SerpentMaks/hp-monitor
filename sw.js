self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let payload;
  try { payload = event.data?.json(); } catch { payload = null; }
  const title = payload?.title || "Состояние HP изменилось";
  const body = payload?.body || "Открой HP Monitor, чтобы посмотреть статус.";
  event.waitUntil(self.registration.showNotification(title, {
    body, icon: new URL("icon-192.png", self.registration.scope).href,
    tag: payload?.id ? `hp-event-${payload.id}` : "hp-monitor",
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL("./#overview", self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((client) => client.url.startsWith(self.registration.scope));
    if (existing) {
      try { await existing.navigate(url); } catch { /* The focused app can refresh its existing view. */ }
      return existing.focus();
    }
    return self.clients.openWindow(url);
  })());
});
