const CACHE_NAME = "fusion-amp-pwa-v36";
const TILE_CACHE_NAME = "fusion-amp-tiles-v1";
const PRECACHE = [
  "./", "./index.html", "./manifest.json",
  "./wx.css", "./wx.js", "./wx-units.js",
  "./wx3d.css", "./wx3d.js", "./wx3d-buildings.js", "./wx3d-close.js",
  "./wx3d-dem.js", "./wx3d-geography.js", "./wx3d-motion.js",
  "./wx3d-scene.js", "./wx3d-surface.js",
  "./vendor/leaflet/leaflet.css", "./vendor/leaflet/leaflet.js"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => Promise.allSettled(PRECACHE.map(u => c.add(u)))));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME && k !== TILE_CACHE_NAME).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  const url = e.request.url;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match("./index.html")));
    return;
  }
  if (/arcgisonline|nationalmap\.gov|rainviewer\.com/.test(url)) {
    e.respondWith(caches.open(TILE_CACHE_NAME).then(c => c.match(e.request).then(r => r || fetch(e.request))));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
