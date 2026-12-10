const CACHE_NAME = 'hogarapp-v2-apk';
const ROOT = new URL(self.registration.scope);
const STATIC_ASSETS = ['./','./index.html','./manifest.webmanifest','./img/icon-192.png','./img/icon-512.png','./img/icon-maskable.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('hogarapp-') && k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname) || req.headers.has('Authorization')) return;
  const isNavigation = req.mode === 'navigate';
  const isStatic = STATIC_ASSETS.some(path => new URL(path, ROOT).pathname === url.pathname);
  if (!isNavigation && !isStatic) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(req, {cache:'no-cache'});
      if (response.ok && isStatic && !url.search) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(req, response.clone()).catch(() => {});
      }
      return response;
    } catch {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req);
      return cached || new Response('HogarApp requiere conexión a Internet.', {status:503, headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }
  })());
});
