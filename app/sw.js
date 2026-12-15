// Service worker: app abre sem internet; dados sempre tentam a rede primeiro.
const CACHE = "linha-certa-__BUILD__"; // trocado pelo código da versão na publicação
const SHELL = [
  "./", "index.html", "styles.css", "manifest.webmanifest",
  "js/ui.js", "js/stats.js", "js/search.js", "js/chart.js", "js/data.js", "js/time.js", "js/favorites.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.includes("/data/")) {
    // network-first: dado novo quando houver internet, último salvo quando não houver
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone(); // clonar antes de devolver, senão o corpo já foi lido
            e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
          }
          return res;
        })
        .catch(() => caches.match(e.request).then((r) => r || Response.error())),
    );
    return;
  }
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
