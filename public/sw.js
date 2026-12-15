// Service worker: keeps Pokémon pictures and the app's own files on the device,
// so repeat games load fast and the app opens without a connection.
const VERSION = "v3";
const APP_CACHE = `app-${VERSION}`;
const SPRITE_CACHE = "sprites-v2";
// Voice clips are about 9 KB each; requests carry ?v=<version>, so re-recorded clips get fresh entries.
const VOICE_CACHE = "voice";
// Optimized pictures are roughly 20–40 KB each, so this stays around 15 MB.
const MAX_SPRITES = 400;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => ![APP_CACHE, SPRITE_CACHE, VOICE_CACHE].includes(k)).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) {
    await cache.put(request, res.clone());
    if (maxEntries) {
      const keys = await cache.keys();
      await Promise.all(keys.slice(0, Math.max(0, keys.length - maxEntries)).map((k) => cache.delete(k)));
    }
  }
  return res;
}

async function networkFirst(request) {
  const cache = await caches.open(APP_CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    const hit = await cache.match(request);
    if (hit) return hit;
    throw new Error("offline");
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin && url.pathname === "/_next/image") {
    event.respondWith(cacheFirst(request, SPRITE_CACHE, MAX_SPRITES));
  } else if (url.origin === self.location.origin && /^\/voice\/\w+\.mp3$/.test(url.pathname)) {
    event.respondWith(cacheFirst(request, VOICE_CACHE, 1500));
  } else if (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request, APP_CACHE));
  } else if (url.origin === self.location.origin && request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  }
});
