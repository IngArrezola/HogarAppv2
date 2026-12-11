const CACHE_NAME = 'hogarapp-v2-calendar-security-r2';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  'https://ingarrezola.github.io/HogarAppv2/img/HogarApp.jpeg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(STATIC_ASSETS))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key.startsWith('hogarapp-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Las solicitudes de Google OAuth, Drive y Calendar no se cachean ni reciben HTML como sustituto.
  if (url.origin !== self.location.origin || req.headers.has('Authorization')) return;

  event.respondWith(
    fetch(req)
      .then(networkResponse => {
        if (networkResponse && networkResponse.status === 200 && (url.origin === self.location.origin || url.hostname === 'ingarrezola.github.io')) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return networkResponse;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        if (req.mode === 'navigate') { const inicio = await caches.match('./index.html'); if (inicio) return inicio; }
        return Response.error();
      })
  );
});