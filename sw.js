const C='stempeecee-a5252edb',F=['./','jszip.min.js','lame.js','font.woff2','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('stempeecee-')&&n!==C).map(n=>caches.delete(n)))).then(()=>clients.claim())));
// på en computer må splitteren bruge flere kerner; det kræver disse to linjer i svaret
const PC=!/iP(hone|ad|od)|Android/.test(navigator.userAgent),iso=r=>{if(!PC||!r||r.status!==200||r.type==='opaque')return r;const h=new Headers(r.headers);h.set('Cross-Origin-Opener-Policy','same-origin');h.set('Cross-Origin-Embedder-Policy','require-corp');return new Response(r.body,{status:200,headers:h})};
// siden selv hentes fra nettet, når der er net, så nye udgaver kommer med; ellers bruges den gemte
addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  if(r.mode==='navigate')e.respondWith((async()=>iso(await(async()=>{const c=await caches.open(C),old=await c.match('./'),net=fetch(r.url,{cache:'no-cache'}).then(x=>{if(x.ok)e.waitUntil(c.put('./',x.clone()));return x.ok?x:old||x});
    net.catch(()=>{});if(!old)return net;return Promise.race([net.catch(()=>old),new Promise(f=>setTimeout(()=>f(old),3000))])})()))());
  else e.respondWith(caches.match(r).then(x=>x||fetch(r)).then(iso))});
