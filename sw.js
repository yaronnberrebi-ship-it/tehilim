// Garde une copie de la page pour l'ouvrir sans internet. Les réservations passent toujours par le réseau.
const S='tehilim-sons-1'; // à augmenter si des sons changent
const C='tehilim-page-7', F=['./','manifest.webmanifest','icone-192.png','icone-512.png','icone-180.png','icone-android-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('tehilim-page-')&&x!==C||x.startsWith('tehilim-sons-')&&x!==S).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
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
  // La voix : ce qui a été écouté est gardé, et relu sans internet.
  if(u.href.startsWith(new URL('son/',self.registration.scope).href)){e.respondWith(son(q,u.origin+u.pathname));return}
  if(F.some(f=>f!=='./'&&u.href===new URL(f,self.registration.scope).href))e.respondWith(caches.match(q,{cacheName:C}).then(r=>r||fetch(q)));
});
const encours=new Map();
async function garder(a){const r=await fetch(a);if(r.status!==200)return r;const b=await r.blob(),t={'Content-Type':r.headers.get('Content-Type')||'audio/mp4','Content-Length':b.size};
  try{await(await caches.open(S)).put(a,new Response(b,{headers:t}))}catch(e){/* téléphone plein : on écoute sans garder */}return new Response(b,{headers:t})}
async function son(q,a){
  let r=await caches.match(a,{cacheName:S});
  if(!r){if(!encours.has(a))encours.set(a,garder(a).finally(()=>encours.delete(a)));r=(await encours.get(a)).clone()}
  // Les iPhone demandent le son par morceaux.
  const m=/^bytes=(\d*)-(\d*)$/.exec(q.headers.get('range')||'');if(!m||r.status!==200)return r;
  const b=await r.blob(),n=b.size,d=m[1]?+m[1]:Math.max(0,n-m[2]),f=m[1]&&m[2]?Math.min(+m[2],n-1):n-1;
  if(d>=n)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}});
  return new Response(b.slice(d,f+1),{status:206,headers:{'Content-Type':r.headers.get('Content-Type'),'Accept-Ranges':'bytes','Content-Range':`bytes ${d}-${f}/${n}`,'Content-Length':f-d+1}});
}
