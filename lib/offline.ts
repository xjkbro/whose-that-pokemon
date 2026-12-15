// Saves everything the game needs to play offline: the app itself, every Pokémon picture
// every voice clip and every cry (about 45 MB). Runs quietly in the background, only when the game
// was opened from its home-screen icon. Each launch fills in whatever is still missing,
// so an interrupted download (or one the device partly cleared) finishes next time.

import { POKEDEX, cryUrl } from "./pokedex";
import { spriteUrl } from "./sprites";

// Keep in sync with public/sw.js.
const SHELL_CACHE = "shell";
const SPRITE_CACHE = "sprites-v2";
const VOICE_CACHE = "voice";
const CRY_CACHE = "cries";

const PARALLEL = 4;

export interface OfflineProgress {
  saved: number;
  total: number;
}

/** True when running as an app opened from the home screen, not in a browser tab. */
export function isInstalled() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

interface Job {
  cache: string;
  url: string;
  headers?: HeadersInit;
}

const absolute = (u: string) => new URL(u, location.origin).href;

/** The app's own files: this page plus every script, style and font it has loaded. */
function shellJobs(): Job[] {
  const urls = new Set<string>([absolute("/")]);
  const loaded = [
    ...performance.getEntriesByType("resource").map((e) => e.name),
    ...[...document.querySelectorAll<HTMLScriptElement>("script[src]")].map((s) => s.src),
    ...[...document.querySelectorAll<HTMLLinkElement>("link[href]")].map((l) => l.href),
  ];
  for (const u of loaded) {
    const url = new URL(u, location.origin);
    if (url.origin === location.origin && url.pathname.startsWith("/_next/static/")) urls.add(url.href);
  }
  return [...urls].map((url) => ({ cache: SHELL_CACHE, url }));
}

async function voiceJobs(): Promise<Job[]> {
  const res = await fetch("/voice/index.json", { cache: "no-cache" }).catch(() => null);
  if (!res?.ok) return [];
  const index = (await res.json()) as { version: string; clips: string[] };
  const cache = await caches.open(VOICE_CACHE);
  // Drop clips from older recordings.
  for (const req of await cache.keys()) {
    const url = new URL(req.url);
    if (url.pathname.endsWith(".mp3") && url.searchParams.get("v") !== index.version) await cache.delete(req);
  }
  return index.clips.map((key) => ({ cache: VOICE_CACHE, url: absolute(`/voice/${key}.mp3?v=${index.version}`) }));
}

function spriteJobs(): Job[] {
  // Ask for WebP, as the browser does for pictures; otherwise the server sends the bigger PNG.
  const headers = { Accept: "image/avif,image/webp,image/*,*/*;q=0.8" };
  return POKEDEX.map((p) => ({ cache: SPRITE_CACHE, url: absolute(spriteUrl(p.id)), headers }));
}

function cryJobs(): Job[] {
  return POKEDEX.filter((p) => p.kind === "species").map((p) => ({ cache: CRY_CACHE, url: absolute(cryUrl(p)) }));
}

function waitUntilOnline(signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (navigator.onLine || signal.aborted) return resolve();
    const done = () => {
      window.removeEventListener("online", done);
      signal.removeEventListener("abort", done);
      resolve();
    };
    window.addEventListener("online", done);
    signal.addEventListener("abort", done);
  });
}

export async function saveForOffline(onProgress: (p: OfflineProgress) => void, signal: AbortSignal) {
  if (!("caches" in window)) return;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return; // the device asked apps to save data

  // Ask the browser not to clear these files when the device is low on space.
  void navigator.storage?.persist?.();

  const jobs = [...shellJobs(), ...(await voiceJobs()), ...cryJobs(), ...spriteJobs()];
  const have = new Map<string, Set<string>>();
  for (const name of [SHELL_CACHE, SPRITE_CACHE, VOICE_CACHE, CRY_CACHE]) {
    have.set(name, new Set((await (await caches.open(name)).keys()).map((r) => r.url)));
  }
  const missing = jobs.filter((j) => !have.get(j.cache)!.has(j.url));

  let saved = jobs.length - missing.length;
  onProgress({ saved, total: jobs.length });

  let next = 0;
  const worker = async () => {
    while (next < missing.length && !signal.aborted) {
      await waitUntilOnline(signal);
      if (signal.aborted) return;
      const job = missing[next++];
      try {
        const res = await fetch(job.url, { headers: job.headers, signal });
        if (res.ok) {
          await (await caches.open(job.cache)).put(job.url, res);
          saved++;
          if (saved % 25 === 0 || saved === jobs.length) onProgress({ saved, total: jobs.length });
        }
      } catch {
        // Lost the connection or the page closed; whatever is missing is tried again next launch.
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  onProgress({ saved, total: jobs.length });
}
