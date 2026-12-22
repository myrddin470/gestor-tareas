/* JCOS PWA. Cachea exclusivamente recursos estáticos, nunca datos de Firebase. */
const VERSION = "jcos-pwa-v19";
const PREFIX = "jcos-gestor-tareas-";
const CACHE = PREFIX + VERSION + "-" + new URL(self.registration.scope).pathname;
const SCOPE = self.registration.scope;
const INDEX = new URL("index.html", SCOPE).href;
const ASSETS = ["index.html","manifest.webmanifest","icon-192.png","icon-512.png","icon-maskable-512.png"].map(p=>new URL(p,SCOPE).href);
const SDK = "https://www.gstatic.com/firebasejs/12.6.0/";
const SDK_ASSETS = ["firebase-app.js","firebase-auth.js","firebase-firestore.js"].map(p=>SDK+p);
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(ASSETS.map(url=>new Request(url,{cache:"reload"})));
    await cache.addAll(SDK_ASSETS.map(url=>new Request(url,{mode:"cors",cache:"reload"})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k.endsWith("-"+new URL(SCOPE).pathname)&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET")return;
  const url=new URL(req.url);
  // Solo la navegación de esta aplicación usa el HTML sin conexión.
  if(req.mode==="navigate"&&(url.href===SCOPE||url.origin===new URL(SCOPE).origin&&(url.pathname===new URL(SCOPE).pathname||url.pathname===new URL(INDEX).pathname))){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      try{
        const abort=new AbortController();const timeout=setTimeout(()=>abort.abort(),4500);
        let response;try{response=await fetch(req,{signal:abort.signal,cache:"no-cache"});}finally{clearTimeout(timeout);}
        if(response.ok){await cache.put(INDEX,response.clone());return response;}
        return await cache.match(INDEX)||response;
      }catch{ return await cache.match(INDEX)||new Response("Abre la aplicación con conexión para completar la primera carga.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});}
    })());
    return;
  }
  // Lista cerrada de recursos de la app y módulos JavaScript estáticos del SDK fijado.
  if(!ASSETS.includes(url.href)&&!(url.origin==="https://www.gstatic.com"&&url.href.startsWith(SDK)&&/\.js$/.test(url.pathname)))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE),saved=await cache.match(req);
    if(saved)return saved;
    const response=await fetch(req);
    if(response.ok)await cache.put(req,response.clone());
    return response;
  })());
});
