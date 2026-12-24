// сначала сеть (свежая версия), без интернета — из кэша
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(clients.claim()));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||!(u.origin===location.origin||u.host==="cdnjs.cloudflare.com"||u.host==="cdn.jsdelivr.net"))return;
e.respondWith(fetch(e.request,u.origin===location.origin?{cache:"no-cache"}:undefined).then(r=>{if(r.ok){const c=r.clone();caches.open("v1").then(k=>k.put(e.request,c))}return r}).catch(()=>caches.match(e.request)))});
