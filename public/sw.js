// Service worker: keeps the app, Pokémon pictures and voice clips on the device, so repeat
// games load fast and the installed app plays offline. When the app is installed to the
// home screen, lib/offline.ts fills these same caches in the background.
// Keep the cache names in sync with lib/offline.ts.
const SHELL_CACHE = "shell"; // the page itself and its scripts, styles and fonts
const SPRITE_CACHE = "sprites-v2"; // optimized pictures, about 17 KB each
const VOICE_CACHE = "voice"; // name clips (about 9 KB each) and voice/index.json
const CRY_CACHE = "cries"; // Pokémon cries, about 9 KB each
const KEEP = [SHELL_CACHE, SPRITE_CACHE, VOICE_CACHE, CRY_CACHE];

// All 1,151 pictures fit; this only stops runaway growth.
const MAX_SPRITES = 2500;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Pictures vary by the Accept header; any saved copy will do, so ignore that when matching.
const MATCH = { ignoreVary: true };

async function cacheFirst(request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request, MATCH);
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

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (res.ok) await cache.put(request, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(request, MATCH);
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname === "/_next/image") {
    event.respondWith(cacheFirst(request, SPRITE_CACHE, MAX_SPRITES));
  } else if (url.pathname === "/voice/index.json") {
    event.respondWith(networkFirst(request, VOICE_CACHE));
  } else if (/^\/voice\/\w+\.mp3$/.test(url.pathname)) {
    // Requests carry ?v=<version>, so re-recorded clips get fresh entries.
    event.respondWith(cacheFirst(request, VOICE_CACHE));
  } else if (/^\/cries\/\d+\.mp3$/.test(url.pathname)) {
    event.respondWith(cacheFirst(request, CRY_CACHE));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, SHELL_CACHE));
  }
});
