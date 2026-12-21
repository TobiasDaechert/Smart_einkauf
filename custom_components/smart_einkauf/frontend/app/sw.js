/* Smart Einkauf – Offline-App: hält die App-Dateien auf dem Handy bereit.
 * Daten (Liste, Läden …) laufen NICHT über diesen Zwischenspeicher, sondern über
 * die Verbindung zu Home Assistant bzw. den Offline-Speicher der Einkaufsliste. */
const CACHE = "se-app-v5";
const SHELL = [
  "/smart_einkauf_app/",
  "/smart_einkauf_app/app.js",
  "/smart_einkauf_app/manifest.json",
  "/smart_einkauf_app/icon-192.png",
  "/smart_einkauf_app/icon-512.png",
  "/smart_einkauf_app/apple-touch-icon.png",
  "/smart_einkauf/smart-einkauf-card.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const isShell = (url) => url.origin === self.location.origin &&
  (url.pathname.startsWith("/smart_einkauf_app/") || url.pathname === "/smart_einkauf/smart-einkauf-card.js");

/* Zuerst aus dem Netz (damit Updates sofort ankommen), nach 4 s oder ohne Netz aus dem Speicher. */
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (!isShell(url)) return;                     // /api, /auth, Websocket … nie zwischenspeichern
  const key = url.pathname === "/smart_einkauf_app/index.html" ? "/smart_einkauf_app/" : url.pathname;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req).then((res) => {
      if (res && res.ok) cache.put(key, res.clone());
      return res;
    });
    const timeout = new Promise((r) => setTimeout(r, 4000));
    try {
      const res = await Promise.race([net, timeout]);
      if (res) return res;
    } catch (err) { /* offline */ }
    const hit = await cache.match(key, { ignoreSearch: true });
    if (hit) return hit;
    return net;
  })());
});
