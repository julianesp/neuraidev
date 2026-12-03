// Service worker de neurai.dev: avisos push de nuevos productos y novedades.
// El push llega sin carga; se consulta el último aviso guardado en el servidor.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let aviso = { titulo: "neurai.dev", cuerpo: "Hay novedades en neurai.dev", url: "/" };
      try {
        const sub = await self.registration.pushManager.getSubscription();
        const q = sub ? "?endpoint=" + encodeURIComponent(sub.endpoint) : "";
        const r = await fetch("/api/notifications/web/ultima" + q, { cache: "no-store" });
        if (r.ok) aviso = await r.json();
      } catch {}
      await self.registration.showNotification(aviso.titulo || "neurai.dev", {
        body: aviso.cuerpo || "",
        icon: "/web-app-manifest-192x192.png",
        badge: "/favicon-96x96.png",
        data: { url: aviso.url || "/" },
      });
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((lista) => {
      for (const c of lista) {
        if (c.url.includes(self.location.origin) && "focus" in c) {
          c.navigate(url);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
