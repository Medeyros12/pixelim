// Pixelim offline: rede primeiro para o app, cache primeiro para as fontes
const CACHE='pixelim-v1';
const APP=['./','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','apple-touch-icon.png'];
const FONTS=[
'https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@600&display=swap',
'https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0,0&display=block'];

async function guardarFonte(c,url){
  const r=await fetch(url);
  if(!r.ok)return;
  const css=await r.clone().text();
  await c.put(url,r);
  await Promise.all([...css.matchAll(/url\((https:[^)]+)\)/g)].map(m=>c.add(m[1])));
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(CACHE);
  await c.addAll(APP.map(u=>new Request(u,{cache:'reload'})));
  await Promise.allSettled(FONTS.map(u=>guardarFonte(c,u)));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('pixelim-')&&k!==CACHE)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const req=e.request,url=new URL(req.url);
  const fonte=/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if(req.method!=='GET'||(!fonte&&!req.url.startsWith(self.registration.scope)))return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    const salvo=await c.match(req,{ignoreVary:true,ignoreSearch:req.mode==='navigate'});
    if(fonte&&salvo)return salvo;
    try{
      const r=await fetch(req,salvo?{signal:AbortSignal.timeout(4000)}:undefined);
      if(r.ok||r.type==='opaque')e.waitUntil(c.put(req,r.clone()));
      return r;
    }catch(err){
      if(salvo)return salvo;
      throw err;
    }
  })());
});
