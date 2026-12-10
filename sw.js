/* Service worker: la app abre sin internet y se actualiza sola cuando hay red. */

const VERSION = 'agenda-tribu-v2.2.0';
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './config.json',
  './datos-iniciales.js',
  './lib/dates.js',
  './lib/model.js',
  './lib/csv.js',
  './lib/ics.js',
  './lib/store.js',
  './lib/sync.js',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/favicon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== VERSION).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((resp) => {
          const copia = resp.clone();
          caches.open(VERSION).then((c) => c.put('./index.html', copia)).catch(() => {});
          return resp;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cacheado) => {
      const red = fetch(req)
        .then((resp) => {
          if (resp && resp.ok) {
            const copia = resp.clone();
            caches.open(VERSION).then((c) => c.put(req, copia)).catch(() => {});
          }
          return resp;
        })
        .catch(() => cacheado);
      return cacheado || red;
    })
  );
});
