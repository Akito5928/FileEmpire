const C='fe-__VERSION__';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('fe-')&&n!==C).map(n=>caches.delete(n)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin) return;
 e.respondWith(caches.open(C).then(async c=>{
  const hit=await c.match(e.request);
  if(hit&&e.request.url.includes('/vendor/')) return hit;
  try{const r=await fetch(e.request); if(r.ok) c.put(e.request,r.clone()); return r;}
  catch(err){if(hit) return hit; throw err;}
 }));
});
