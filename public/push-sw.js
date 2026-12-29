// Avisos push. Lo importa el service worker que genera vite-plugin-pwa (workbox.importScripts).
self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data.json();
  } catch {
    // Sin datos igual hay que mostrar algo: iPhone corta los avisos si llega uno y no se ve.
  }
  e.waitUntil(
    self.registration.showNotification(d.title || "Floripa", {
      body: d.body || "Hay algo nuevo",
      tag: d.tag,
      // En Android, un aviso con la misma etiqueta que otro sin leer lo reemplaza en silencio: así vuelve a sonar.
      // Sin etiqueta no puede ir en true: el navegador lo rechaza y no muestra nada.
      renotify: !!d.tag,
      icon: "/icon-192.png",
      badge: "/badge.png",
      data: { ir: d.ir || "hoy" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const ir = (e.notification.data && e.notification.data.ir) || "hoy";
  e.waitUntil(
    (async () => {
      const abiertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // La vista previa (?hoy=) es una simulación: ahí el aviso no tiene sentido.
      const c = abiertas.find((x) => !new URL(x.url).searchParams.has("hoy"));
      if (!c) return self.clients.openWindow(`/?ir=${ir}`);
      c.postMessage({ ir });
      return c.focus().catch(() => self.clients.openWindow(`/?ir=${ir}`));
    })(),
  );
});
