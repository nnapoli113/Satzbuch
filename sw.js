// Zeigt die App immer aus dem Speicher. Bei jeder neuen Version die Nummer erhöhen:
// Dann lädt das iPhone alle Dateien gemeinsam neu und nutzt sie ab dem nächsten Öffnen.
const C='satzbuch-3',F=['./','index.html','app.js','katalog.js','vergleich.js','barlow-600.woff2','barlow-700.woff2','exercises.json','manifest.json','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.startsWith('satzbuch')).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
});
