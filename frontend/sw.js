// JJ_THE ONE service worker — safe network-first navigation, cache v2
const CACHE = "jj-the-one-shell-v2";
const SHELL = ["/","/index.html","/catalog.html","/library.html","/daily.html","/poem.html","/about.html","/commissions.html","/donate.html","/premium.html","/request.html","/contact.html","/privacy.html","/copyright.html","/css/style.css","/js/config.js","/js/api.js","/js/ui.js","/js/library.js","/js/daily.js","/js/poem.js","/js/player.js","/manifest.webmanifest","/icon.svg"];
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).catch(()=>{}));self.skipWaiting();});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("jj-the-one-shell-")&&key!==CACHE).map(key=>caches.delete(key)))));self.clients.claim();});
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==self.location.origin||url.pathname.startsWith("/api/"))return;
 if(req.mode==="navigate"){
  event.respondWith(fetch(req).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(req,copy));}return response;}).catch(async()=>{
   const cached=await caches.match(req);if(cached)return cached;
   if(url.pathname==="/"||url.pathname==="/index.html")return(await caches.match("/"))||(await caches.match("/index.html"));
   return new Response("This page is unavailable offline. Please reconnect and try again.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
  }));return;
 }
 event.respondWith(caches.match(req).then(cached=>cached||fetch(req).then(response=>{if(response.ok&&["style","script","image","font"].includes(req.destination)){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(req,copy));}return response;})));
});