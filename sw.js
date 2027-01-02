const C="tom-pos-v10-update-indicator-order-persistence";
const FILES=["./","index.html","bootstrap.min.css","manifest.webmanifest","icon-192.png","icon-512.png","logo.webp","logo-transparent.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// newest version when online, saved copy when offline
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET") return;
  e.respondWith(fetch(e.request).then(r=>{ const copy=r.clone(); caches.open(C).then(c=>c.put(e.request,copy)); return r; })
    .catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
