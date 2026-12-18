const CACHE = "jj-the-one-shell-v1";
const SHELL = ["./", "./index.html", "./catalog.html", "./library.html", "./daily.html", "./poem.html", "./css/style.css", "./js/config.js", "./js/api.js", "./js/ui.js", "./js/library.js", "./js/daily.js", "./js/poem.js", "./js/player.js", "./manifest.webmanifest", "./icon.svg"];
self.addEventListener("install", event => { event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener("activate", event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))); self.clients.claim(); });
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.includes("/api/")) return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
    if (response.ok && (event.request.destination === "document" || event.request.destination === "style" || event.request.destination === "script" || event.request.destination === "image")) {
      const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(event.request, copy));
    }
    return response;
  }).catch(() => caches.match("./index.html"))));
});