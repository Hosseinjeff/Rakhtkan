// Lets the game install as an app and open with no network: every file the
// game loads is kept the first time it is fetched, and served from the device
// afterwards. Bump VERSION to make installed copies fetch fresh files.

const VERSION = 'rakhtkan-v2';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll([
      './',
      './index.html',
      './manifest.webmanifest',
      './assets/icon.svg',
      './assets/icon-192.png',
      './assets/icon-512.png'
    ])).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.location.origin)) return;

  // Network first, so a new version shows up as soon as there is a connection;
  // the stored copy is what keeps the game working without one.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((hit) => hit || caches.match('./index.html')))
  );
});
