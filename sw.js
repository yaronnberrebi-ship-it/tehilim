// Garde une copie de la page pour l'ouvrir sans internet. Les réservations passent toujours par le réseau.
const C='tehilim-page-6', F=['./','manifest.webmanifest','icone-192.png','icone-512.png','icone-180.png','icone-android-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('tehilim-page-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const q=e.request,u=new URL(q.url);
  if(q.method!=='GET')return;
  // La page : toujours la plus récente ; copie gardée si le réseau ne répond pas en 4 secondes.
  if(q.mode==='navigate'){
    const net=fetch(q).then(async r=>{if(r.ok){const c=await caches.open(C);await c.put('./',r.clone())}return r});
    e.waitUntil(net.catch(()=>{}));
    e.respondWith((async()=>{const copie=await caches.match('./',{cacheName:C});if(!copie)return net;
      return Promise.race([net.then(r=>r.ok?r:copie).catch(()=>copie),new Promise(ok=>setTimeout(()=>ok(copie),4000))])})());
    return;
  }
  // Les polices : gardées après la première visite, pour que la page soit pareille sans internet.
  if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){
    e.respondWith(caches.open('tehilim-polices-1').then(async c=>{const g=await c.match(q);if(g)return g;const r=await fetch(q);if(r.ok||r.type==='opaque')await c.put(q,r.clone());return r}));
    return;
  }
  if(F.some(f=>f!=='./'&&u.href===new URL(f,self.registration.scope).href))e.respondWith(caches.match(q,{cacheName:C}).then(r=>r||fetch(q)));
});
