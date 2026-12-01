// Service worker minimo: serve solo a rendere l'app installabile. Non mette nulla in cache,
// così gli aggiornamenti arrivano sempre subito.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
