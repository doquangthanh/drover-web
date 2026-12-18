// Drover app shell cache. Only hashed UI assets (/ui/assets/*) are cached: they never change under the same name.
// Pages, /rpc, /ws, /static and anything with a token always go to the network.
const CACHE = "drover-shell-v1";
const KEEP = 150;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith("drover-shell-") && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function trim(cache) {
  const keys = await cache.keys();
  for (const req of keys.slice(0, Math.max(0, keys.length - KEEP))) await cache.delete(req);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith("/ui/assets/") || url.search) return;
  event.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok) { await cache.put(req, res.clone()); trim(cache); }
    return res;
  }));
});
