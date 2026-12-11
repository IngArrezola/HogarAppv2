const CACHE_NAME = 'hogarapp-v2-offline-r2';
const root = new URL('./', self.location.href);
const APP_URL = new URL('index.html', root).href;
const MODE_URL = new URL('api/licencias/estado', root).href;
const STATIC_ASSETS = ['manifest.webmanifest','img/HogarApp.jpeg','img/bienvenida.png'];
let mode = null;
async function readMode(){const r=await fetch(MODE_URL,{cache:'no-store',credentials:'same-origin'});if(r.status===404)return 'setup';if(!r.ok)throw Error('No se pudo consultar el modo');const j=await r.json();return j.mode==='setup'?'setup':'enforce';}
async function verifiedApp(r){return r.ok&&!r.redirected&&(r.headers.get('Content-Type')||'').includes('text/html')&&(await r.clone().text()).includes('hogarapp-offline-v1');}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  mode=await readMode();const cache=await caches.open(CACHE_NAME);
  if(mode==='setup'){const r=await fetch(APP_URL,{cache:'reload'});if(!await verifiedApp(r))throw Error('No se pudo preparar HogarApp sin conexión');await cache.put(APP_URL,r);}
  await Promise.allSettled(STATIC_ASSETS.map(async p=>{const u=new URL(p,root).href;const r=await fetch(u,{cache:'reload'});if(r.ok&&!r.redirected)await cache.put(u,r);}));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{await Promise.all((await caches.keys()).filter(k=>k.startsWith('hogarapp-')&&k!==CACHE_NAME).map(k=>caches.delete(k)));await self.clients.claim();})()));
self.addEventListener('message',e=>{if(e.data?.type==='SKIP_WAITING')e.waitUntil(self.skipWaiting());});
self.addEventListener('fetch',event=>{
  const req=event.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==root.origin||req.headers.has('Authorization'))return;
  if(!u.pathname.startsWith(root.pathname))return;const path=u.pathname.slice(root.pathname.length);
  // Never cache OAuth, API replies, license tickets or activation pages.
  if(path.startsWith('api/')||path==='activar'||path==='sw.js')return;
  if(req.mode==='navigate'&&(path===''||path==='index.html')){
    event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);let r;try{r=await fetch(req,{cache:'no-store'});}catch(e){const saved=await cache.match(APP_URL);return saved||new Response('Abre HogarApp con internet al menos una vez para preparar el modo sin conexión.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}
      // A server denial or redirect is authoritative; never substitute the offline shell.
      try{mode=await readMode();if(mode!=='setup')await cache.delete(APP_URL);else if(await verifiedApp(r))await cache.put(APP_URL,r.clone());}catch(_){/* Keep last successful cache only on temporary network error. */}
      if(r.redirected||r.status===401||r.status===403)await cache.delete(APP_URL);return r;
    })());return;
  }
  if(path==='manifest.webmanifest'||path.startsWith('img/'))event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);try{const r=await fetch(req);if(r.ok&&!r.redirected)await cache.put(req,r.clone());return r;}catch(_){return (await cache.match(req))||Response.error();}})());
});
