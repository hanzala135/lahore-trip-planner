/* Service worker: caches the app files so the app and saved route cards open offline.
   Network first (always revalidated), cache only when offline. Map tiles are not cached. */
const CACHE = "tp-v15";
const TILES = "tp-tiles-v1", MAX_TILES = 1500;
const FILES = ["./", "index.html", "404.html", "css/style.css", "js/data.js", "js/router.js", "js/speech.js", "js/app.js", "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css",
  "vendor/leaflet/images/marker-icon.png", "vendor/leaflet/images/marker-icon-2x.png", "vendor/leaflet/images/marker-shadow.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== TILES).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// Map tiles you have viewed are kept (up to 1500) so those areas show offline. No bulk download (OpenStreetMap policy).
async function tile(req) {
  const c = await caches.open(TILES), hit = await c.match(req);
  const net = fetch(req).then(async (r) => {
    if (r.ok) { await c.put(req, r.clone()); const ks = await c.keys(); for (let i = 0; i < ks.length - MAX_TILES; i++) await c.delete(ks[i]); }
    return r;
  }).catch(() => hit);
  return hit || net;
}
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === "GET" && url.hostname === "tile.openstreetmap.org") return e.respondWith(tile(e.request));
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  e.respondWith(fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" })
    .then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || caches.match("index.html"))));
});
