// Kill-switch service worker.
// A previous project on localhost:3000 may have left a service worker registered
// against /sw.js. This replacement unregisters itself, clears all caches, and
// reloads open tabs so the real app loads fresh. It never caches anything.
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: 'window' });
      for (const client of clients) {
        client.navigate(client.url);
      }
    })(),
  );
});

// Always go to the network; never serve stale cached responses.
self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});
