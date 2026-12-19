// JJ_THE ONE service worker — refreshable app shell with safe offline fallback.
const CACHE = "jj-the-one-shell-v3";
const SHELL = [
  "/", "/index.html", "/404.html", "/about.html", "/account.html", "/admin.html", "/auth.html",
  "/catalog.html", "/commissions.html", "/contact.html", "/copyright.html", "/daily.html",
  "/donate.html", "/library.html", "/poem.html", "/premium.html", "/privacy.html", "/request.html",
  "/verify.html", "/css/style.css", "/js/config.js", "/js/api.js", "/js/ui.js", "/js/player.js",
  "/js/home.js", "/js/catalog.js", "/js/poem.js", "/js/admin.js", "/js/account.js",
  "/js/daily.js", "/js/donate.js", "/js/library.js", "/manifest.webmanifest", "/icon.svg"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => key.startsWith("jj-the-one-shell-") && key !== CACHE).map(key => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy));
        }
        return response;
      }).catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        if (url.pathname === "/" || url.pathname === "/index.html") {
          return (await caches.match("/")) || (await caches.match("/index.html")) ||
            new Response("JJ_THE ONE is unavailable offline.", { status: 503 });
        }
        return new Response("This page is unavailable offline. Please reconnect and try again.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      })
    );
    return;
  }

  // Always check the network first for scripts and styles so deployed fixes replace stale code.
  if (req.destination === "script" || req.destination === "style") {
    event.respondWith(
      fetch(req).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy));
        }
        return response;
      }).catch(async () => (await caches.match(req)) || Response.error())
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => cached || fetch(req).then(response => {
      if (response.ok && ["image", "font"].includes(req.destination)) {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(req, copy));
      }
      return response;
    }))
  );
});
