/* Lexo shell — v1.
   Network-first for navigations (fresh site always wins), cache-first for
   same-origin static assets, pass-through for anything remote. */
const VERSION = 'lexo-shell-v1';
const PRECACHE = ['/', '/app', '/icon.svg', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

const STATIC_EXT = /\.(js|css|png|jpg|jpeg|webp|svg|ico|woff2?)$/;

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // APIs, OSM, Firebase — straight to network

  // Navigations — network-first, fall back to the cached shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy));
          return res;
        })
        .catch(() => caches.match(request).then((hit) => hit ?? caches.match('/app')))
    );
    return;
  }

  // Static assets — cache-first with background revalidate.
  if (STATIC_EXT.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((hit) => {
        const fetched = fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((cache) => cache.put(request, copy));
          }
          return res;
        }).catch(() => hit);
        return hit ?? fetched;
      })
    );
  }
});
