const C='fe-__VERSION__';
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(['./','style.css','app.js','archive-worker.js','manifest.webmanifest','icon.svg','vendor/ffmpeg/index.js'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('fe-')&&n!==C).map(n=>caches.delete(n)))).then(()=>clients.claim())));
// GitHub Pagesはヘッダーを設定できないため、ここでクロスオリジン分離を付ける
const iso=r=>{const h=new Headers(r.headers); h.set('Cross-Origin-Opener-Policy','same-origin'); h.set('Cross-Origin-Embedder-Policy','require-corp'); return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h});};
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin) return;
 e.respondWith(caches.open(C).then(async c=>{
  const hit=await c.match(e.request);
  if(hit&&e.request.url.includes('/vendor/')) return iso(hit);
  try{const r=await fetch(e.request); if(r.ok) c.put(e.request,r.clone()); return iso(r);}
  catch(err){if(hit) return iso(hit); throw err;}
 }));
});
